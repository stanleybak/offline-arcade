# decor_lib.py : parts shared by the decor_*.py scripts (nature and decor sprites). Not a sprite script itself.
# Everything is built from kit.py's solids, in game coordinates (see the top of kit.py).
#   lathe(x, y, prof, mat)           surface of revolution from a profile of (radius, z) points (basins, bowls, pedestals)
#   blob(x, y, z, r, mat, ...)       flat irregular disc (water, banks, mulch)
#   stalk(x, y, h, dx, dy, r0, r1, mat)   curved tapering stem that leans by (dx, dy) at its tip; returns the tip
#   bloom(x, y, h, col, kind)        one big, readable flower: tulip daisy spike poppy sun rose
#   mushroom, fern, leaf_litter, cattail, rush
#   broadleaf(x, y, h, r, shape, tones, ...)   forest tree: round tall wide cloud
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from kit import _fruit

LITE = (KEY * .65 + WASH * .35)

def lathe(x, y, prof, mat, n=16, smooth=True, closed=False):
    "Surface of revolution about the vertical through (x, y). prof: (radius, z) points, bottom outside to top inside."
    vs, fs = [], []; m = len(prof)
    for r, z in prof:
        for j in range(n): a = 6.2832 * j / n; vs.append((x + math.cos(a) * r, y + math.sin(a) * r, z))
    for i in range(m if closed else m - 1):
        i2 = (i + 1) % m
        for j in range(n): j2 = (j + 1) % n; fs.append((i * n + j, i * n + j2, i2 * n + j2, i2 * n + j))
    if not closed: fs.append(tuple(range(n))); fs.append(tuple((m - 1) * n + j for j in range(n)))
    mesh(vs, fs, mat, smooth)

def blob(x, y, z, r, mat, th=.012, wob=.1, n=22, sx=1, sy=1, ph=0.0):
    "A flat irregular disc lying on z."
    pts = []
    for j in range(n):
        a = 6.2832 * j / n; q = r * (1 + wob * math.sin(2 * a + ph) + wob * .6 * math.sin(3 * a + ph * 2.3))
        pts.append((x + math.cos(a) * q * sx, y + math.sin(a) * q * sy, z))
    prism(pts, (0, 0, th), mat)

def stalk(x, y, h, dx=0.0, dy=0.0, r0=.012, r1=.004, mat='leaf:leaf.dark', seg=3, n=5, z=0.0):
    "A curved tapering stem from (x, y, z) that rises h and leans (dx, dy) at the tip. Returns the tip point."
    p = Vector((x, y, z))
    for i in range(seg):
        t = (i + 1) / seg; q = Vector((x + dx * t * t, y + dy * t * t, z + h * t))
        limb(p, q, r0 + (r1 - r0) * i / seg, r0 + (r1 - r0) * t, mat, n); p = q
    return p

def bloom(x, y, h=.2, col='accent.poppy', kind='tulip', centre='accent.sun', s=1.0, z=0.0, stem='leaf:leaf.dark'):
    "One flower with a head big enough to read at game size."
    m = 'flower:' + C(col, 'accent'); dx, dy = rnd(-.03, .03), rnd(-.03, .03)
    t = stalk(x, y, h, dx, dy, .009 * s, .006 * s, stem, 2, 4, z)
    for sg in (-1, 1):
        if kind in ('tulip', 'sun', 'spike'): stalk(x, y, h * rnd(.45, .65), sg * rnd(.03, .06) * s, rnd(-.04, .04) * s, .016 * s, .003, 'leaf:leaf.mid', 3, 4, z)
        else: ball(x + sg * .022 * s, y + rnd(-.015, .015), z + h * rnd(.3, .5), .026 * s, 'leaf:leaf.mid', sy=.55, sz=.45, sub=1)
    if kind == 'tulip':
        ball(t.x, t.y, t.z + .02 * s, .033 * s, m, sz=1.3, sub=2); ball(t.x, t.y, t.z + .045 * s, .024 * s, 'flower:' + shade(C(col, 'accent'), .22), sz=.9, sub=1)
    elif kind == 'daisy':
        for i in range(6): a = i * 1.047; ball(t.x + math.cos(a) * .03 * s, t.y + math.sin(a) * .03 * s, t.z + .004, .022 * s, m, sz=.55, sub=1)
        ball(t.x, t.y, t.z + .014, .02 * s, 'flower:' + C(centre, 'accent'), sz=.8, sub=1)
    elif kind == 'spike':
        for i in range(5): ball(t.x + rnd(-.006, .006), t.y + rnd(-.006, .006), t.z - .07 * s + i * .034 * s, (.032 - i * .0045) * s, m, sub=1, jit=.12)
    elif kind == 'poppy':
        ball(t.x, t.y, t.z + .008, .042 * s, m, sz=.6, sub=2, jit=.06); ball(t.x, t.y, t.z + .024 * s, .015 * s, 'flower:#3b2a3a', sz=.6, sub=1)
    elif kind == 'sun':
        for i in range(9): a = i * .698; ball(t.x + math.cos(a) * .05 * s, t.y + math.sin(a) * .05 * s, t.z + .004, .026 * s, m, sz=.5, sub=1)
        ball(t.x, t.y, t.z + .012, .04 * s, 'flower:#7a4a22', sz=.55, sub=2)
    else:  # rose: a tight round head
        ball(t.x, t.y, t.z + .012, .036 * s, m, sz=.85, sub=2, jit=.08); ball(t.x, t.y, t.z + .03 * s, .02 * s, 'flower:' + shade(C(col, 'accent'), .2), sz=.7, sub=1)
    return t

def pebbles(n, x0, y0, x1, y1, col='wall.stone', r=(.02, .04)):
    for i in range(n): ball(rnd(x0, x1), rnd(y0, y1), .008, rnd(*r), 'stone:' + C(col, 'wall'), sz=.6, sub=1, jit=.15, smooth=False)

def mushroom(x, y, s=1.0, col='#e2463a'):
    "A toadstool with a spotted cap."
    cyl(x, y, 0, .018 * s, .06 * s, 'paint:#fff3dc', .014 * s, 7)
    ball(x, y, .06 * s, .045 * s, 'fruit:' + C(col), sz=.65, sub=2)
    for i in range(4): a = i * 1.7 + rnd(0, 1); ball(x + math.cos(a) * .022 * s, y + math.sin(a) * .022 * s, .06 * s + .022 * s, .009 * s, 'paint:#fffdf5', sz=.5, sub=1)

def fern(x, y, s=1.0, n=7, tones=('leaf.dark', 'leaf.mid', '#8fd04f')):
    "A rosette of arching fronds."
    for i in range(n):
        a = i * 6.283 / n + rnd(-.3, .3); l = rnd(.13, .19) * s; d = Vector((math.cos(a), math.sin(a), 0)); side = Vector((-d.y, d.x, 0))
        col = 'leaf:' + C(tones[2] if d.dot(LITE) > .2 else tones[1] if d.dot(LITE) > -.4 else tones[0], 'leaf'); prev = None
        for k in range(5):
            t = k / 4; c = Vector((x, y, 0)) + d * l * t + Vector((0, 0, l * (.95 * t - .75 * t * t) * 1.6 + .01)); w = .045 * s * (1 - t * .85) * (0.5 if k == 0 else 1)
            cur = (c - side * w + Vector((0, 0, -.012 * s)), c, c + side * w + Vector((0, 0, -.012 * s)))
            if prev: mesh([prev[0], prev[1], prev[2], cur[0], cur[1], cur[2]], [(0, 1, 4, 3), (1, 2, 5, 4)], col)
            prev = cur

def leaf_litter(n, x0, y0, x1, y1, cols, r=.022):
    "Fallen leaves or petals lying flat."
    for i in range(n):
        with at(rnd(x0, x1), rnd(y0, y1), .004, rnd(0, 180)): ball(0, 0, 0, r * rnd(.8, 1.2), 'flower:' + C(pick(cols)), sx=1.3, sy=.7, sz=.15, sub=1)

def cattail(x, y, h=.6, dx=0.0, dy=0.0, s=1.0, head='#7a4526'):
    "A bulrush: tall green stem with a brown velvety head and a little spike."
    t = stalk(x, y, h, dx, dy, .011 * s, .008 * s, 'leaf:#5d9a3a', 3, 5)
    d = Vector((dx * .25, dy * .25, h * .34)).normalized()
    limb(t, t + d * .13 * s, .024 * s, .024 * s, 'cloth:' + head, 7); ball(*(t + d * .13 * s), .024 * s, 'cloth:' + head, sub=1); ball(*t, .024 * s, 'cloth:' + head, sub=1)
    limb(t + d * .13 * s, t + d * .2 * s, .006 * s, .003, 'straw:#c9b46a', 4)

def rush(x, y, h=.5, dx=0.0, dy=0.0, w=.017, col='#6fb04a', plume=None):
    "A reed blade: thick at the foot, bending to a point; plume: a colour for a feathery seed head."
    t = stalk(x, y, h, dx, dy, w, .003, 'leaf:' + C(col, 'leaf'), 4, 4)
    if plume:
        for i in range(5): ball(t.x + dx * .04 * i, t.y + dy * .04 * i, t.z - .03 + i * .036, .04 - i * .006, 'straw:' + C(plume), sx=.8, sy=.8, sz=1.3, sub=1, jit=.15)
    return t

def trunk(h, r, top, mat='wood:leaf.trunk', roots=5):
    "Flared roots and a two-part trunk from the origin to `top` (use inside at())."
    for i in range(roots):
        a = i * 6.283 / roots + rnd(-.3, .3); limb((math.cos(a) * r * 2.4, math.sin(a) * r * 2.4, 0), (math.cos(a) * .03, math.sin(a) * .03, h * .4), r * .45, r, mat, 6)
    limb((0, 0, 0), top * .5, r * 1.8, r * 1.35, mat, 9); limb(top * .5, top * 1.2, r * 1.35, r * 1.05, mat, 9)

def broadleaf(x, y, h=1.4, r=.46, shape='round', tones=('leaf.dark', 'leaf.mid', 'leaf.light'), bark='wood:leaf.trunk', lean=0.0, blossom=None, nbl=40, fruit=None, birch=False, clump=None):
    """A forest tree about h tall whose canopy is about r wide. shape: 'round' (full ball of lobes), 'tall' (a column of
    stacked lobes), 'wide' (a flat spreading crown), 'cloud' (separate airy lobes on boughs). Returns the foliage surface."""
    with at(x, y, 0):
        th = h * {'round': .36, 'tall': .26, 'wide': .44, 'cloud': .42}[shape]; top = Vector((lean, lean * .5, th)); tr = r * .1 if not birch else r * .075
        trunk(th, tr, top, bark)
        if birch:
            for i in range(6):
                t = rnd(.12, 1.1); p = top * t; a = rnd(0, 6.28)
                with at(p.x, p.y, p.z, math.degrees(a)): box(tr * 1.2, 0, 0, tr * .5, tr * 1.4, .014, 'paint:#4a3d3a', .002)
        ms = []
        if shape == 'round':
            cz = h - r * .74; ms = [(top.x * 1.2, top.y * 1.2, cz + r * .2, r * .64)]; a0 = rnd(0, 6.28)
            for i in range(5):
                a = a0 + i * 1.2566 + rnd(-.25, .25); d = r * rnd(.46, .56)
                ms.append((top.x + math.cos(a) * d, top.y + math.sin(a) * d, cz - r * rnd(.12, .3), r * rnd(.44, .54)))
                if i % 2 == 0: limb(top * .85, (top.x + math.cos(a) * d * .7, top.y + math.sin(a) * d * .7, cz - r * .35), r * .07, r * .04, bark, 6)
        elif shape == 'tall':
            z0 = th + r * .55; n = 4
            for i in range(n):
                t = i / (n - 1); rr = r * (1.0 - .16 * t - .34 * t * t) * rnd(.94, 1.04); a = rnd(0, 6.28); off = r * .16 * (1 - t)
                ms.append((top.x + math.cos(a) * off, top.y + math.sin(a) * off, z0 + (h - r * .5 - z0) * t, rr * .86))
            for i in range(3): a = i * 2.1 + rnd(0, 1); ms.append((top.x + math.cos(a) * r * .5, top.y + math.sin(a) * r * .5, z0 - r * .08 + i * r * .3, r * .5))
        elif shape == 'wide':
            cz = h - r * .5; ms = [(top.x, top.y, cz + r * .12, r * .56)]; a0 = rnd(0, 6.28)
            for i in range(6):
                a = a0 + i * 1.047 + rnd(-.2, .2); d = r * rnd(.6, .7)
                ms.append((top.x + math.cos(a) * d, top.y + math.sin(a) * d, cz - r * rnd(.1, .2), r * rnd(.4, .47)))
                if i % 2 == 0: limb(top * .9, (top.x + math.cos(a) * d * .8, top.y + math.sin(a) * d * .8, cz - r * .3), r * .075, r * .04, bark, 6)
        else:
            a0 = rnd(0, 6.28); ms = [(top.x, top.y, h - r * .5, r * .56)]
            for i in range(4):
                a = a0 + i * 1.571 + rnd(-.3, .3); d = r * rnd(.55, .7); zz = th + r * .35 + (h - th - r) * (i % 3) / 2.4; rr = r * rnd(.4, .5)
                ms.append((top.x + math.cos(a) * d, top.y + math.sin(a) * d, zz, rr)); limb(top * (.6 + .12 * i), (top.x + math.cos(a) * d * .8, top.y + math.sin(a) * d * .8, zz - rr * .3), tr * .7, tr * .3, bark, 6)
            limb(top * 1.1, (top.x, top.y, h - r * .7), tr * 1.0, tr * .5, bark, 7)
        s = leafy(ms, tones, clump=clump or .078 * (r / .5) ** .5)
        if blossom: _fruit(s, nbl, .028, 'flower:' + C(blossom, 'leaf'), .07, False)
        if fruit: _fruit(s, 10, .045, 'fruit:' + C(fruit))
    return s

# ==================================================================================================================
# RENDERING WITH A CONTROLLED GROUND SHADOW, AND THE PARTS OF THE SECOND ROUND
#   run_decor(type=(w, h, n, fn), ...)   like kit.run, but with the decor set's ONE SHADOW RULE and a second finishing step:
#       low pieces: a real but short shadow ('short': the ground has a steeper sun of its own, 0.3 tile of shadow per tile of height);
#       tall pieces (trees, pines, reeds, posts, lamps, the arch): canopy_shadow(): one soft ellipse as wide as the crown, set
#       slightly down-right of the foot, and no sun streak.  decor_post.py then smooths the shadow, fades it to zero before the
#       picture's edge and adds a 3 px transparent margin.
#   ground_shadow(mode, length, soft, gain), shadow_blob(x, y, rx, ry, z, rot), canopy_shadow(x, y, rx, ry)
#   leafy(masses, tones, ...)            foliage of mixed clump sizes with clumps that stick out of the outline
#   sprinkle(surf, n, gap)               n camera-side points of a foliage surface;  floret, cluster: small flowers on them
#   crag(x, y, r, ...)                   a boulder with softened facets, a flat lighter top, a crack, a strata ledge, moss, lichen
#   lit_mesh, bough_tier                 faceted conifer parts whose sunlit faces take a lighter tone
#   box_hedge(a, b, ...), topiary        clipped hedge in chunky clusters with a light top; a clipped ball
#   picket(a, b, post, ...), fence_post  the kit's own picket fence (as on the cottages), one post per segment
#   ltufts, skirt                        light grass tucked against the foot of an object
#   glassy(name, col, alpha)             a see-through material (falling water)
#   pool(x, y, z, r, ...)                still water with a pale rim band, a darker middle and ripple arcs
#   potted(x, y, r, ...), flagstones(...), bird(x, y, z, rot, col)
# ==================================================================================================================
from kit import _finalize, POINTS, _g2b, _lin, _raw, _emit, _M
from mathutils.bvhtree import BVHTree
_SH = dict(mode='kit', length=.3, soft=10, gain=.55); _BLOBS = []

def ground_shadow(mode='short', length=.3, soft=10, gain=.55): _SH.update(mode=mode, length=length, soft=soft, gain=gain)
def shadow_blob(x, y, rx, ry=None, z=.2, rot=0):
    p = _M[-1] @ Vector((x, y, z)); _BLOBS.append((p.x, p.y, p.z, rx, ry or rx, rot))

def _setup_shadow(sc, ground):
    if _SH['mode'] == 'kit' and not _BLOBS: return
    key = bpy.data.objects['key']; blobs = []
    for i, (x, y, z, rx, ry, rot) in enumerate(_BLOBS):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=8, radius=1)
        bmesh.ops.transform(bm, matrix=Matrix.Translation((x, -y, z)) @ Matrix.Rotation(math.radians(-rot), 4, 'Z') @ Matrix.Diagonal((rx, ry, min(rx, ry) * .12, 1)), verts=bm.verts[:])
        me = bpy.data.meshes.new('blob%d' % i); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('blob%d' % i, me); sc.collection.objects.link(o)
        o.visible_camera = False; o.visible_diffuse = False; o.visible_glossy = False; o.visible_transmission = False; o.visible_volume_scatter = False; blobs.append(o)
    def coll(name, objs, state):
        c = bpy.data.collections.new(name)
        for o in objs: c.objects.link(o)
        for co in c.collection_objects: co.light_linking.link_state = state
        return c
    # the kit's suns light the model only (and never see the blobs); the ground gets a sun of its own
    key.light_linking.receiver_collection = coll('key_recv', [ground], 'EXCLUDE')
    if blobs: key.light_linking.blocker_collection = coll('key_block', blobs, 'EXCLUDE')
    L = _SH['length'] if _SH['mode'] != 'kit' else math.hypot(KEY.x, KEY.y) / KEY.z
    hk = math.hypot(KEY.x, KEY.y); to = Vector((KEY.x, KEY.y, hk / L)).normalized()
    l = bpy.data.lights.new('gsun', 'SUN'); l.energy = _SH['gain'] * math.pi; l.color = (1, .93, .78); l.angle = math.radians(_SH['soft'] if _SH['mode'] != 'kit' else 5)
    o = bpy.data.objects.new('gsun', l); sc.collection.objects.link(o); o.rotation_euler = (-_g2b(to)).to_track_quat('-Z', 'Y').to_euler()
    o.light_linking.receiver_collection = coll('g_recv', [ground], 'INCLUDE')
    if _SH['mode'] == 'blob': o.light_linking.blocker_collection = coll('g_block', blobs, 'INCLUDE')

def render_decor(name, fw, fh, points=None, variant=0):
    "kit.render_sprite with the ground shadow set up by ground_shadow() and shadow_blob()."
    t0 = time.time(); sc = bpy.context.scene; pts = _finalize()
    sx, sy = -KEY.x / KEY.z, -KEY.y / KEY.z; xs, ys = [], []
    if _SH['mode'] != 'kit': k = _SH['length'] / math.hypot(sx, sy) if _SH['mode'] == 'short' else 0; sx, sy = sx * k, sy * k
    for v in pts:
        X, Y = project(*v); xs.append(X); ys.append(Y)
        if v[2] > .02: X, Y = project(v[0] + v[2] * sx, v[1] + v[2] * sy, 0); xs.append(X); ys.append(Y)
    for x, y, z, rx, ry, rot in _BLOBS:
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)): X, Y = project(x + dx * max(rx, ry) * 1.3, y + dy * max(rx, ry) * 1.3, 0); xs.append(X); ys.append(Y)
    pad = 44 if _SH['mode'] != 'kit' else 16      # room for the faint sky shadow to fade out before the frame
    fx0, fy0 = math.floor(min(xs)) - pad, math.floor(min(ys)) - pad; W, H = math.ceil(max(xs)) + pad - fx0, math.ceil(max(ys)) + pad - fy0
    sc.render.resolution_x, sc.render.resolution_y = W, H
    cx, cy = fx0 + W / 2, fy0 + H / 2; u, v = cx / (32 * SCALE), cy / (16 * SCALE); tx, ty = (u + v) / 2, (v - u) / 2
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = max(W, H) / PPU; cam.clip_start = 1; cam.clip_end = 300
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = (math.radians(60), 0, math.radians(45))
    look = Vector((-math.cos(math.radians(30)) * math.sqrt(.5), math.cos(math.radians(30)) * math.sqrt(.5), -.5)); co.location = Vector((tx, -ty, 0)) - look * 100
    me = bpy.data.meshes.new('ground'); r = 60; me.from_pydata([(-r, -r, 0), (r, -r, 0), (r, r, 0), (-r, r, 0)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new('ground', me)
    sc.collection.objects.link(g); g.is_shadow_catcher = True; g.location = (0, 0, -.0015)
    gm = bpy.data.materials.new('ground'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*_lin('#7dc845'), 1); me.materials.append(gm)
    _setup_shadow(sc, g); sc.cycles.transparent_max_bounces = 8; sc.cycles.samples = max(sc.cycles.samples, 224); sc.cycles.adaptive_threshold = .006
    tmp = tempfile.mkdtemp(prefix='appletown_'); png = os.path.join(tmp, 'r.png'); sc.render.filepath = png
    bpy.ops.render.render(write_still=True)
    allp = dict(POINTS); allp.update(points or {})
    meta = dict(type=name, variant=variant, w=fw, h=fh, scale=SCALE, zpx=ZPX, png=png, img=IMG, anchor=[-fx0, -fy0], dev=False, raw=False,
                points={k: [round(project(*p)[0] - fx0, 1), round(project(*p)[1] - fy0, 1)] for k, p in allp.items()}, seconds=round(time.time() - t0, 1))
    mj = os.path.join(tmp, 'meta.json'); json.dump(meta, open(mj, 'w'))
    r = subprocess.run([PY, os.path.join(HERE, 'post.py'), mj], capture_output=True, text=True, env=dict(os.environ, APPLETOWN_KEEP_PNG=tmp))
    if r.returncode: print(r.stdout, r.stderr[-600:]); raise SystemExit('post.py failed')
    # second step (decor_post.py): smooth the shadow, fade it to zero before the edge, add a transparent margin
    r = subprocess.run([PY, os.path.join(HERE, 'decor_post.py'), os.path.join(tmp, '%s_%d.png' % (name, variant)), name, str(variant), '3'], capture_output=True, text=True)
    print('SPRITE %s_%d  %dx%d  render %.1fs  %s %s' % (name, variant, W, H, time.time() - t0, r.stdout.strip(), r.stderr.strip()[-600:]), flush=True)
    if r.returncode: raise SystemExit('decor_post.py failed')

def run_decor(**types):
    "kit.run for decor scripts: same command line, rendered by render_decor."
    want = ARGS[0] if ARGS else None; wv = int(ARGS[1]) if len(ARGS) > 1 else None
    for name, (w, h, n, fn) in types.items():
        if want and want != name: continue
        for v in range(n):
            if wv is not None and wv != v: continue
            reset(1000 + v * 77 + sum(map(ord, name))); _BLOBS.clear(); _SH.update(mode='short', length=.3, soft=10, gain=.55)
            pts = fn(v); render_decor(name, w, h, pts, v)

def leafy(masses, tones=('leaf.dark', 'leaf.mid', 'leaf.light'), clump=.07, density=1.0, flat=.62, stick=.14, accent=None, accent_p=0.0, core=None, bias=0.0):
    """Leafy masses like kit.foliage, but the clumps come in three sizes and some stand out of the outline, so the
    silhouette is leafy. accent: tones used for a share accent_p of the clumps. Returns (point, outward direction) pairs."""
    surf = []; cs = [(Vector(m[:3]), m[3]) for m in masses]
    for c, r in cs: ball(c.x, c.y, c.z, r * .9, 'leaf:' + C(core or tones[0], 'leaf'), sz=.9, sub=2, jit=.06)
    for c, r in cs:
        base = clump * (r / .3) ** .3; n = max(12, int(density * 52 * (r / .3) ** 2 * (.085 / base) ** 2)); ph = rnd(0, 6.28)
        for i in range(n):
            zz = 1 - 1.75 * (i + .5) / n; rr = math.sqrt(max(0, 1 - zz * zz)); a = ph + i * 2.39996; d = Vector((math.cos(a) * rr, math.sin(a) * rr, zz * .92))
            k = rnd(); f = .6 if k < .42 else 1.0 if k < .84 else 1.5; out = 1.0
            if rnd() < stick: out = 1 + rnd(.08, .17); f = rnd(.9, 1.2)
            p = c + d * r * out
            if any(o is not c and (p - o).length < orr * .84 for o, orr in cs): continue
            s = d.normalized().dot(LITE) + rnd(-.3, .3) + bias; tone = tones[2] if s > .5 else tones[1] if s > -.05 else tones[0]
            if accent and rnd() < accent_p: tone = pick(accent)
            cr = base * f * rnd(.85, 1.15)
            ball(p.x, p.y, p.z, cr, 'leaf:' + C(tone, 'leaf'), sx=rnd(.9, 1.2), sy=rnd(.9, 1.2), sz=flat * rnd(.85, 1.15), sub=2, jit=.12)
            surf.append((p + d * cr * .55, d.normalized()))
    return surf

def sprinkle(surf, n, gap=.1, view=(.61, .61, .5), spread=.45):
    "Pick n well-spaced points on the camera side of a foliage surface."
    view = Vector(view); c = sorted(surf, key=lambda s: -s[1].dot(view) + rnd(-spread, spread)); done = []
    for p, d in c:
        if len(done) >= n: break
        if d.dot(view) < .0 or any((p - q).length < gap for q, _ in done): continue
        done.append((p, d))
    return done

def _frame(d):
    d = d.normalized(); u = d.cross(Vector((0, 0, 1))); u = u.normalized() if u.length > .05 else Vector((1, 0, 0)); return d, u, d.cross(u)
def floret(p, d, r=.026, col='#fff3f7', centre='#f06a9a', n=5):
    "A small five-petal flower facing along d."
    d, u, v = _frame(d); q = p + d * r * .3
    for i in range(n): a = i * 6.283 / n; c = q + (u * math.cos(a) + v * math.sin(a)) * r * .62; ball(c.x, c.y, c.z, r * .5, 'flower:' + C(col, 'accent'), sub=1)
    c = q + d * r * .3; ball(c.x, c.y, c.z, r * .32, 'flower:' + C(centre, 'accent'), sub=1)
def cluster(p, d, r=.05, cols=('#ff8fbd', '#ffc2dc'), n=10, dome=.45):
    "A flat-domed head of many tiny florets (hydrangea, elder, rowan) facing along d."
    d, u, v = _frame(d)
    for i in range(n):
        q = math.sqrt((i + .5) / n) * r; a = i * 2.39996; c = p + (u * math.cos(a) + v * math.sin(a)) * q + d * (r * dome * (1 - (q / r) ** 2) + r * .15)
        ball(c.x, c.y, c.z, r * rnd(.3, .4), 'flower:' + C(cols[i % len(cols)], 'accent'), sub=1)

def crag(x, y, r=.2, col='wall.stone', sx=1.0, sy=1.0, sz=.8, rot=0, top=.72, jit=.13, moss=0.0, lichen=0, crack=True, strata=True, violet=0.0, sink=.3, sub=2):
    """A boulder: lumpy, with softened facets, a flattened top in a lighter tone, a damp darker foot, a crack and a strata
    ledge on the camera side, a mossy cap (moss 0..1) and `lichen` pale spots. violet: tint of the shaded (+x) faces."""
    col = C(col, 'wall'); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        v.co *= 1 + rnd(-jit, jit); v.co.x *= sx; v.co.y *= sy; v.co.z *= sz
        if v.co.z > top * sz: v.co.z = top * sz + (v.co.z - top * sz) * .12 + v.co.x * .05
        if v.co.z < -sink * sz: v.co.z = -sink * sz
        v.co *= r; v.co.z += sink * sz * r - .015
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r * .05, offset_type='OFFSET', segments=2, profile=.5, affect='EDGES')
    bm.normal_update(); bm.verts.index_update(); H = max(v.co.z for v in bm.verts); a0 = math.radians(rot)
    groups = {}
    for f in bm.faces:
        nw = Vector((f.normal.x * math.cos(a0) - f.normal.y * math.sin(a0), f.normal.x * math.sin(a0) + f.normal.y * math.cos(a0), f.normal.z)); cz = f.calc_center_median().z
        g = 'top' if nw.z > .8 and cz > H * .7 else 'foot' if cz < H * .16 else 'shade' if violet and nw.x > .45 and nw.z < .6 else 'body'
        groups.setdefault(g, []).append([v.index for v in f.verts])
    mats = dict(top=shade(col, .2), body=col, foot=mix(col, '#4a3d5a', .28), shade=mix(col, '#7462a8', violet))
    tree = BVHTree.FromBMesh(bm); vs = [v.co.copy() for v in bm.verts]; bm.free()
    def side(a, z):                                         # the surface point at world angle a, height z
        a -= a0; o = Vector((math.cos(a) * r * 4, math.sin(a) * r * 4, z)); h = tree.ray_cast(o, Vector((-math.cos(a), -math.sin(a), 0))); return h[0], h[1]
    def down(px, py): h = tree.ray_cast(Vector((px, py, 5)), Vector((0, 0, -1))); return h[0], h[1]
    with at(x, y, 0, rot):
        for g, fs in groups.items(): _raw(vs, fs, 'stone:' + mats[g], True)
        if crack:
            a = math.radians(rnd(20, 70)); prev = None; z = H * .98; k = 0
            while z > H * .22:
                p, nrm = side(a, z)
                if p and prev: limb(prev, p + nrm * .002, r * (.03 - k * .003), r * (.027 - k * .003), 'paint:' + mix(col, '#2f2440', .72), 4)
                if p: prev = p + nrm * .002
                a += rnd(-.22, .22); z -= H * rnd(.1, .16); k += 1
                if k == 3 and prev:                             # a short side branch
                    q, n2 = side(a + .5, z + H * .02)
                    if q: limb(prev, q + n2 * .002, r * .018, r * .008, 'paint:' + mix(col, '#2f2440', .72), 4)
        if strata:
            z0 = H * rnd(.34, .46); tilt = H * rnd(-.07, .07); prev = None
            for i in range(15):
                a = math.radians(-35 + i * 11.5); p, nrm = side(a, z0 + tilt * math.cos(a))
                if p and prev:
                    limb(prev, p + nrm * .001, r * .018, r * .018, 'stone:' + mix(col, '#3d3050', .4), 4); up = Vector((0, 0, r * .03))
                    limb(prev + up, p + nrm * .001 + up, r * .014, r * .014, 'stone:' + shade(col, .28), 4)
                prev = (p + nrm * .001) if p else None
        for i in range(int(34 * moss * (r / .2) ** 1.5)):
            a = rnd(0, 6.28); q = math.sqrt(rnd()) * r * moss; px, py = math.cos(a) * q * sx - r * .12, math.sin(a) * q * sy + r * .05; p, nrm = down(px, py)
            if p and nrm.z > .25: ball(p.x, p.y, p.z + .004, r * rnd(.09, .2), 'leaf:' + pick(['#6fae3a', '#8cc84a', '#5a9a36', '#a3d655']), sz=.5, sub=1, jit=.15)
        for i in range(lichen):
            p, nrm = side(math.radians(rnd(-20, 110)), H * rnd(.25, .8))
            if p: c = pick(['#e9d98a', '#d6e2a6', '#f0b765']); ball(*(p + nrm * .001), r * rnd(.035, .06), 'flower:' + c, sub=1); ball(*(p + nrm * .001 + Vector((rnd(-.02, .02), rnd(-.02, .02), rnd(-.012, .012)))), r * rnd(.025, .04), 'flower:' + c, sub=1)

def spruce(x, y, h=1.5, r=.4, tiers=4, tones=('leaf.pineDark', 'leaf.pine'), bark='wood:leaf.trunkDark', lean=(0, 0), stop=None, trunk_=True, n=9, droop=1.0, z=0.0, tip=None):
    """A pine built like kit.pine (a short trunk and drooping pointed skirts) that can lean by `lean` at its top, stop
    after `stop` tiers (for a twin top) and take a paler `tip` tone on its last tier. Returns the centre line point at each tier."""
    line = []
    with at(x, y, z):
        tb = h * .14
        if trunk_:
            cyl(0, 0, 0, r * .17, tb + .1, bark, r * .12, 8)
            for i in range(4): a = i * 1.57 + rnd(0, .8); limb((math.cos(a) * r * .22, math.sin(a) * r * .22, 0), (0, 0, tb * .7), r * .04, r * .09, bark, 5)
        span = h - tb
        for i in range(tiers if stop is None else stop):
            t = i / tiers; z0 = tb + span * t * .92; rr = r * (1 - t * .78); hh = span * (1 / tiers) * 1.75 if i < tiers - 1 else h - z0; ph = rnd(0, 6.28)
            cx, cy = lean[0] * t * t, lean[1] * t * t; t1 = min(1, (z0 + hh - tb) / span); ax, ay = lean[0] * t1 * t1, lean[1] * t1 * t1
            vs = [(ax + rnd(-.01, .01), ay + rnd(-.01, .01), z0 + hh), (cx, cy, z0 + hh * .2)]
            for j in range(2 * n):
                a = ph + j * math.pi / n; q = rr * (rnd(.92, 1.08) if j % 2 == 0 else rnd(.64, .74)); vs.append((cx + math.cos(a) * q, cy + math.sin(a) * q, z0 - (rnd(.04, .09) * (r / .4) * droop if j % 2 == 0 else -.02)))
            fs = []
            for j in range(2 * n): k = 2 + j; k2 = 2 + (j + 1) % (2 * n); fs += [(0, k, k2), (1, k2, k)]
            mesh(vs, fs, 'leaf:' + C(tip if tip and i == tiers - 1 else tones[i % 2], 'leaf')); line.append(Vector((cx, cy, z0)))
    return line

def box_hedge(a, b, h=.3, w=.2, flowers=None, nfl=6, face=1, ends=True):
    """A clipped hedge from a to b in chunky leaf clusters (the size of the clusters on the shrubs): a clean flat top in the
    sunlit tones (leaf.light / leaf.mid), the +y side in leaf.hedge / leaf.mid, the +x side in the darker tone, a dark foot.
    flowers: colours for nfl big clustered blossom heads per tile on the top and on the side `face` (+1 or -1)."""
    A, B = Vector((*a, 0)), Vector((*b, 0)); L = (B - A).length; ang = math.atan2(B.y - A.y, B.x - A.x); rot = math.degrees(ang); hw = w / 2
    lt, md, hg, dk, dp = C('leaf.light'), C('leaf.mid'), C('leaf.hedge'), C('leaf.dark'), C('leaf.deep')
    TOP = [mix(lt, md, .25), mix(lt, md, .5), lt, mix(lt, md, .7)]
    def side_tones(sg):                                     # the side whose local normal is (0, sg): which way does it face in the world?
        nx, ny = -math.sin(ang) * sg, math.cos(ang) * sg
        if ny > .5: return [mix(hg, md, .55), mix(hg, md, .85), mix(hg, md, .3)]     # the lit (+y) face
        if nx > .5: return [mix(dk, hg, .55), mix(dk, hg, .3), mix(dk, hg, .75)]     # the shaded (+x) face
        return [hg, mix(dk, hg, .5)]
    surf = []
    with at(A.x, A.y, 0, rot):
        box(L / 2, 0, 0, L, w - .09, h - .06, 'leaf:' + mix(dk, dp, .4), .03)
        R = .05; nx = max(2, round(L / .062))
        for sg in (-1, 1):                                  # the sides: three staggered, uneven rows of round clusters, darker at the foot
            T = side_tones(sg)
            for k, zz in enumerate((.055, h * .4, h * .68)):
                for i in range(nx + 1):
                    px = L * (i + (.5 if k % 2 else 0)) / nx + rnd(-.02, .02)
                    if px > L + .012 or px < -.012: continue
                    tone = mix(pick(T), dp, .3) if k == 0 else pick(T) if rnd() < .85 else mix(pick(T), lt, .25)
                    rr = R * rnd(.78, 1.18); ball(px, sg * (hw - rr * .72), zz + rnd(-.022, .022), rr, 'leaf:' + tone, sx=rnd(.95, 1.2), sy=.8, sz=rnd(.8, 1.0), sub=2, jit=.12)
                    surf.append((Vector((px, sg * hw, zz)), Vector((0, sg, .1)), sg))
            for i in range(nx + 1):                         # the shoulder, where the side turns into the top
                px = L * i / nx + rnd(-.02, .02); rr = R * rnd(.85, 1.1)
                ball(px, sg * (hw - rr * .8), h - rr * .78, rr, 'leaf:' + (pick(TOP) if rnd() < .6 else pick(T)), sx=rnd(.95, 1.2), sy=.85, sz=.75, sub=2, jit=.12)
        rows = 2 if w > .17 else 1; nt = max(2, round(L / .07))
        for k in range(rows):                               # the clipped flat top, in the sunlit tones
            for i in range(nt + 1):
                py = (k - .5) * (hw * .7) if rows > 1 else 0; px = L * (i + (.5 if k else 0)) / nt + rnd(-.018, .018)
                if px > L + .012: continue
                rr = R * rnd(.95, 1.25); ball(px, py + rnd(-.012, .012), h - rr * .42, rr, 'leaf:' + pick(TOP), sx=rnd(.95, 1.2), sy=rnd(.95, 1.15), sz=.46, sub=2, jit=.1)
                surf.append((Vector((px, py, h + .004)), Vector((0, 0, 1)), 0))
        if ends:
            for px, sg in ((0, -1), (L, 1)):
                for py, zz in ((-hw * .45, .08), (hw * .45, .08), (0, h * .5), (-hw * .4, h * .68), (hw * .4, h * .68)):
                    ball(px + sg * .004, py, zz, R * rnd(.9, 1.05), 'leaf:' + pick([hg, mix(hg, md, .5), mix(dk, hg, .5)]), sx=.6, sy=rnd(1.0, 1.2), sz=rnd(.85, 1.0), sub=2, jit=.1)
        if flowers:
            n = max(1, round(nfl * L)); k = 0
            for i in range(n):
                px = L * (i + rnd(.3, .7)) / n
                if i % 2 == 0: p = Vector((px, face * (hw - .012), h * rnd(.42, .62))); d = Vector((0, face, .25))
                else: p = Vector((px, face * rnd(-.02, hw * .45), h - .008)); d = Vector((0, face * .25, 1))
                cluster(p, d, rnd(.046, .056), flowers, 8, .5)
    return surf

def topiary(x, y, z, r=.15, stem=.0):
    "A clipped ball of leaves with a clean sunlit highlight, its centre at height z (on a short stem if stem > 0)."
    lt, md, hg, dk = C('leaf.light'), C('leaf.mid'), C('leaf.hedge'), C('leaf.dark')
    if stem: cyl(x, y, z - r - stem, .022, stem + r * .5, 'wood:leaf.trunk', .018, 6)
    ball(x, y, z, r * .86, 'leaf:' + mix(dk, hg, .4), sub=2); n = 46; ph = rnd(0, 6.28)
    for i in range(n):
        zz = 1 - 1.9 * (i + .5) / n; rr = math.sqrt(max(0, 1 - zz * zz)); a = ph + i * 2.39996; d = Vector((math.cos(a) * rr, math.sin(a) * rr, zz)); s = d.dot(LITE.normalized())
        tone = lt if s > .72 else mix(lt, md, .5) if s > .42 else md if s > .08 else mix(hg, md, .4) if s > -.3 else mix(dk, hg, .5)
        p = Vector((x, y, z)) + d * r * .8; ball(p.x, p.y, p.z, r * .36 * rnd(.92, 1.08), 'leaf:' + tone, sub=2, jit=.07)

def fence_post(x, y, h=.28, col='wall.boardWhite'):
    "The post of the kit's picket fence (kit.fence): a square post with a pyramid cap."
    m = 'board:' + C(col); box(x, y, 0, .055, .055, h, m, .008); cyl(x, y, h, .036, .03, m, .0, 4, False)

def picket(a, b, post='a', col='wall.boardWhite', h=.25, side=1):
    """A picket fence from a to b ((x, y) points) that is the kit's own fence (kit.fence: same pickets, spacing, rails,
    height and post as on the cottages), with the pickets on the `side` (+1: left of a->b, -1: right) of the rails.
    post: 'a', 'b', 'both' or None."""
    fence([a, b] if side > 0 else [b, a], 'picket', col, h, posts=False)
    if post in ('a', 'both'): fence_post(a[0], a[1], h + .03, col)
    if post in ('b', 'both'): fence_post(b[0], b[1], h + .03, col)

def ltufts(n, x0, y0, x1, y1, avoid=(), flowers=.0, s=.9, tones=('leaf.mid', '#8fd04f', 'ground.grassLight', '#84c94a')):
    "Like kit.tufts, in lighter greens: for grass tucked against the foot of an object."
    for i in range(n):
        x, y = rnd(x0, x1), rnd(y0, y1)
        if any(a[0] <= x <= a[2] and a[1] <= y <= a[3] for a in avoid): continue
        tuft(x, y, s * rnd(.8, 1.15), tones)
        if rnd() < flowers:
            fx, fy = x + rnd(-.03, .03), y + rnd(-.03, .03); hh = rnd(.04, .07)
            limb((fx, fy, 0), (fx, fy, hh), .004, .004, 'leaf:leaf.mid', 3); ball(fx, fy, hh, .019, 'flower:' + C(pick(['accent.white', 'accent.sun', 'accent.pink'])), sz=.6, sub=1)
def skirt(x, y, r, n=5, a0=.3, a1=5.2, flowers=.0, s=.9):
    "n light tufts hugging a round base of radius r, between the angles a0 and a1 (radians, from +x towards +y)."
    for i in range(n):
        a = a0 + (a1 - a0) * (i + rnd(.2, .8)) / n; q = r + rnd(.0, .035); ltufts(1, x + math.cos(a) * q, y + math.sin(a) * q, x + math.cos(a) * q, y + math.sin(a) * q, flowers=flowers, s=s)

def canopy_shadow(x, y, rx, ry=None, z=.28, dx=.09, dy=-.03, gain=.8, soft=14):
    """THE SHADOW RULE for everything tall (trees, pines, reeds, posts, lamps): no sun streak; one soft ellipse on the ground,
    as wide on screen as the crown (rx: half its width in tiles along the screen's horizontal), flat (ry), set slightly
    down-right of the foot at (x, y)."""
    ground_shadow('blob', soft=soft, gain=gain); shadow_blob(x + dx, y + dy, rx, ry or rx * .55, z, -45)

def lit_mesh(verts, faces, tones, centre=None, smooth=False, kind='leaf', cuts=(.42, -.02)):
    """A faceted mesh whose faces take one of three tones (dark, mid, light) by how far they face the sun, so the
    sunlit left side of a faceted tree is clearly lighter than its right. centre: a point inside, to tell outward."""
    vs = [Vector(v) for v in verts]; c = Vector(centre) if centre else sum(vs, Vector()) / len(vs); R = _M[-1].to_3x3(); lite = LITE.normalized(); g = ([], [], [])
    for f in faces:
        n = (vs[f[1]] - vs[f[0]]).cross(vs[f[2]] - vs[f[0]])
        if n.length < 1e-9: continue
        n.normalize(); m = sum((vs[i] for i in f), Vector()) / len(f)
        if n.dot(m - c) < 0: n = -n
        d = (R @ n).normalized().dot(lite); g[2 if d > cuts[0] else 1 if d > cuts[1] else 0].append(f)
    for fs, t in zip(g, tones):
        if fs: mesh(vs, fs, kind + ':' + C(t, 'leaf'), smooth)

def bough_tier(z0, r, n, droop, hh, tones, ph=0.0, width=.5, lift=.0, core=True, cx=0.0, cy=0.0):
    """One whorl of n separate boughs round the trunk at (cx, cy): each a ridged, pointed blade from the trunk at z0 + hh out
    to radius r, its tip droop below z0 (negative: swept up). width: blade width as a share of the gap between boughs."""
    for j in range(n):
        a = ph + j * 6.283 / n + rnd(-.12, .12); rr = r * rnd(.88, 1.1); d = Vector((math.cos(a), math.sin(a), 0)); sd = Vector((-d.y, d.x, 0)); w = rr * math.sin(3.1416 / n) * 2 * width
        root = Vector((cx, cy, z0 + hh)); mid = Vector((cx, cy, z0 + hh * .45 + lift)) + d * rr * .55; tip = Vector((cx, cy, z0 - droop * rnd(.8, 1.2))) + d * rr
        sl, sr = mid - sd * w + Vector((0, 0, -hh * .3)), mid + sd * w + Vector((0, 0, -hh * .3)); under = Vector((cx, cy, z0 + hh * .1))
        lit_mesh([root, mid, tip, sl, sr, under], [(0, 3, 1), (0, 1, 4), (1, 3, 2), (1, 2, 4), (5, 3, 2), (5, 2, 4), (5, 0, 3), (5, 4, 0)], tones, centre=(mid + under) / 2 + Vector((0, 0, -.02)))
    if core: lit_mesh(*_cone(cx, cy, z0 - .02, r * .5, hh * 1.25, 7), tones[:1] * 3)

def _cone(x, y, z, r, h, n=8):
    vs = [(x, y, z + h)] + [(x + math.cos(i * 6.283 / n) * r, y + math.sin(i * 6.283 / n) * r, z) for i in range(n)]
    return vs, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [tuple(range(n, 0, -1))]

def glassy(name, col, alpha=.4, glow=.25, rough=.15):
    "A see-through material (water in the air). Returns its material string; make it inside the build function."
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c = (*_lin(col), 1)
    b.inputs['Base Color'].default_value = c; b.inputs['Alpha'].default_value = alpha; b.inputs['Roughness'].default_value = rough
    b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = glow
    import kit; kit.MATS[name] = m; return name

def _arc(x, y, z, r, a0, a1, wd, mat, th=.003, n=10, sx=1, sy=1):
    pts = [(x + math.cos(a0 + (a1 - a0) * i / n) * (r + wd / 2 * math.sin(math.pi * i / n)) * sx, y + math.sin(a0 + (a1 - a0) * i / n) * (r + wd / 2 * math.sin(math.pi * i / n)) * sy, z) for i in range(n + 1)]
    pts += [(x + math.cos(a0 + (a1 - a0) * i / n) * (r - wd / 2 * math.sin(math.pi * i / n)) * sx, y + math.sin(a0 + (a1 - a0) * i / n) * (r - wd / 2 * math.sin(math.pi * i / n)) * sy, z) for i in range(n - 1, 0, -1)]
    prism(pts, (0, 0, th), mat)

def pool(x, y, z, r, wob=0.0, sx=1, sy=1, ph=0.0, ripples=((.0, .0, .34), (.0, .0, .62)), glints=True, rcol='#dff7ff'):
    """Still water: a pale band at the rim, the main tone, and two darker rings towards the middle, with ripple arcs.
    ripples: (cx, cy, radius) in units of r: arcs of pale rings round those centres."""
    w1, w2, w3 = C('ground.water1'), C('ground.water2'), C('ground.water3')
    blob(x, y, z, r, 'fruit:' + mix(w1, '#ffffff', .35), .006, wob, 28, sx, sy, ph)
    blob(x, y, z + .003, r * .9, 'fruit:' + mix(w1, w2, .75), .006, wob, 28, sx, sy, ph)
    blob(x - r * .03 * sx, y - r * .03 * sy, z + .006, r * .7, 'fruit:' + mix(w2, w3, .4), .006, wob * 1.2, 26, sx, sy, ph + .6)
    blob(x - r * .06 * sx, y - r * .06 * sy, z + .009, r * .44, 'fruit:' + mix(w2, w3, .85), .005, wob * 1.5, 22, sx, sy, ph + 1.2)
    for k, (cx, cy, rr) in enumerate(ripples):
        for a0, a1 in ((.4 + k, 1.9 + k), (3.3 + k * .7, 4.5 + k * .7)): _arc(x + cx * r * sx, y + cy * r * sy, z + .0145, rr * r, a0, a1, .035 * r / (.5 if r > .4 else .32) * .4 + .008, 'paint:' + rcol, .003, 10, sx, sy)
    if glints:
        for gx, gy, gl in ((-.5, -.2, .16), (-.42, -.34, .09)):
            with at(x + gx * r * sx, y + gy * r * sy, z + .015, -45): box(0, 0, 0, gl * r, .02 * r / .5 + .006, .003, 'emit:#f4fdff', .0)

def potted(x, y, r=.08, col='roof.terracotta', flowers=('accent.poppy', '#ffb3a8'), tones=('leaf.dark', 'leaf.mid', 'leaf.light'), square=False, heads=5):
    "A pot or square tub with a tight clipped ball of small leaves and a few flat flower heads."
    c = C(col)
    if square:
        s = r * 2.2; box(x, y, 0, s, s, s, 'board:' + c, .012); box(x, y, s - .02, s + .03, s + .03, .035, 'paint:' + shade(c, .18), .01); box(x, y, 0, s + .02, s + .02, .03, 'paint:' + shade(c, -.15), .008); z = s + .01
    else:
        cyl(x, y, 0, r * .72, r * 1.3, 'paint:' + c, r, 12); cyl(x, y, r * 1.3, r * 1.12, r * .26, 'paint:' + shade(c, .1), n=12); z = r * 1.5
    cyl(x, y, z - .004, r * .9, .008, 'soil:ground.soilDark', n=10)
    R = r * 1.25; s = leafy([(x, y, z + R * .8, R)], tones, clump=.03, density=1.25, stick=.1)
    for p, d in sprinkle(s, heads, R * .75): cluster(p, d, R * .3, flowers, 7)
    return z + R * 1.7

def flagstones(x0, y0, x1, y1, size=.24, h=.024, cols=('#dccdb0', '#d3c3a3', '#e2d4b9'), edge='#b3a283'):
    "Warm paving slabs in broken courses, each on a slightly larger, darker foot so the edge reads."
    ny = max(1, round((y1 - y0) / size)); sy = (y1 - y0) / ny
    for j in range(ny):
        x = x0
        while x < x1 - .02:
            sx = min(x1 - x, size * rnd(.8, 1.5))
            if x1 - (x + sx) < size * .45: sx = x1 - x
            box(x + sx / 2, y0 + (j + .5) * sy, 0, sx - .006, sy - .006, h * .5, 'stone:' + edge, .004)
            box(x + sx / 2, y0 + (j + .5) * sy, h * .45, sx - .022, sy - .022, h * rnd(.6, .8), 'stone:' + pick(cols), .008); x += sx

def bird(x, y, z, rot=0, col='#4a90e2', belly='#fff3dc', s=1.0):
    "A small perched songbird facing local +x."
    with at(x, y, z, rot, s):
        ball(0, 0, .035, .034, 'paint:' + col, sx=1.35, sz=.95, sub=2); ball(.012, 0, .028, .028, 'paint:' + belly, sx=1.2, sz=.8, sub=2)
        ball(.036, 0, .066, .024, 'paint:' + col, sub=2); limb((.054, 0, .066), (.078, 0, .062), .008, .001, 'paint:#f2a12e', 4)
        ball(.047, .014, .072, .005, 'paint:#2a1a2a', sub=1); ball(.047, -.014, .072, .005, 'paint:#2a1a2a', sub=1)
        prism([(-.03, -.012, .04), (-.03, .012, .04), (-.085, .009, .056), (-.085, -.009, .056)], (0, 0, .008), 'paint:' + shade(col, -.2))
        for sy_ in (-1, 1): ball(-.004, sy_ * .027, .04, .024, 'paint:' + shade(col, -.18), sx=1.3, sy=.35, sz=.75, sub=1); limb((.006, sy_ * .01, .012), (.006, sy_ * .01, -.004), .003, .003, 'paint:#f2a12e', 3)
