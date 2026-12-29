# kit.py : Appletown's modelling and rendering kit for Blender 4.0 (Cycles, CPU, no denoiser).
#
# A building script does `from kit import *`, builds a model with the functions below, and the kit renders it from the
# game's angle to img/<type>_<variant>.webp and records the anchor and named points in img/sprites.json.
# Run one script:   env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P appletown/blender/cottage.py -- cottage 1
# Run everything:   ~/.venv/bin/python3 appletown/blender/build.py        (see README.md)
#
# COORDINATES. Everything in this kit is given in GAME coordinates: x and y in tiles exactly as in ISO_CONTRACT.md
# (the footprint is x in [0, w], y in [0, h]; (0, 0) is the north corner; +x runs down-right and +y down-left on screen)
# and z up, also in tiles. One unit of height is ZPX = 39.19 map pixels (the contract's K.ZT = 39). The kit flips y when
# it hands the mesh to Blender, so never touch Blender objects directly. The LEFT wall 'L' of a body is its +y face
# (lit), the RIGHT wall 'R' is its +x face (shaded). Angles `rot` are degrees about z, from +x towards +y.
# Materials are strings 'kind:colour': kind is one of KINDS (paint, plaster, wood, board, roof, brick, stonewall, stone,
# metal, leaf, soil, straw, cloth, fruit, flower, glass, glasslit, water, emit); colour is a palette name from PAL
# ('terracotta', 'wall.cream', 'door.blue', ...) or '#rrggbb'.
#
# SCENE AND EXPORT
#   run(type=(w, h, variants, fn), ...)   main entry of a script: for each requested variant calls reset(), fn(variant), render_sprite
#   reset(seed)                           empty scene with the game camera's lights, world and render settings
#   render_sprite(name, w, h, points=None, variant=0)   render, crop, convert to WebP, record in sprites.json
#   mark(name, x, y, z)                   name a point (smoke, door, hub ...) to be recorded as image pixels
#   project(x, y, z) -> (X, Y)            the contract's projection, in image pixels at SCALE relative to the north corner
#   at(x, y, z, rot, s)                   `with at(...):` everything built inside is moved, turned and scaled
#   on(body, wall, u, z)                  `with on(...):` local frame on a wall: x along the wall from its screen-left end, y outward
#   seed(n), rnd(a, b), pick(list)        the kit's seeded random numbers
#   C(name), shade(col, a), mix(a, b, t)  palette lookup and colour helpers (shade as in STYLE.md: + warm light, - violet dark)
# SOLIDS
#   box(x, y, z, sx, sy, sz, mat, bev, rot)   beveled box, centred on (x, y), standing on z
#   cyl(x, y, z, r, h, mat, r2, n)        cylinder or cone frustum standing on z
#   ball(x, y, z, r, mat, sx, sy, sz, sub, jit)   (squashed, lumpy) sphere centred on the point
#   limb(p0, p1, r0, r1, mat)             tapered round bar between two points (branches, handles, axles, wheels)
#   prism(poly, vec, mat)                 any flat polygon of 3D points pushed along a vector
#   slab(poly, th, mat)                   flat polygon thickened along its upward normal
#   quad(p0, p1, p2, p3, mat)             one flat face with 0..1 texture coordinates (glass panes)
#   mesh(verts, faces, mat)               any mesh from points and faces
# WALLS
#   walls(x0, y0, x1, y1, h, mat, z, style, base, trim, ...) -> Body   wall block with stone base, corner trim and top
#                                         plate; style 'plain' (plaster, brick, stonewall), 'board', 'siding' or 'timber'
#   window(body, wall, u, z, w, h, shutters, flowerbox, awning, lit, bars, ...)   frame, glass, glazing bars, sill, extras
#   door(body, wall, u, w, h, col, steps, porch, lamp, glass, double, ...)        frame, panelled leaf, knob, steps, porch
#   barn_door(body, wall, u, z, w, h, col, trim, ramp)   double plank doors with cross braces (z given: a loft door)
#   sign_board(body, wall, u, z, icon, ...), hanging_sign(body, wall, u, z, icon, ...), icon(name, size)
#                                         icons: apple loaf bottle star cross wheat egg cheese yarn flower
# ROOFS (all take the Body and return a Roof with .zat(x, y), .ridge_z, .ridge)
#   roof_gable, roof_hip, roof_gambrel, roof_mansard, roof_flat, roof_cone(x, y, z, r, h)
#                                         styles: tile shingle slate thatch plank metal; eaves, fascia, ridge tiles
#   chimney(x, y, z0, z1, ...) -> top     stack with cap and pot; marks 'smoke'
#   dormer(roof, body, wall, u, ...)      small gabled window on a roof slope
#   weathervane(x, y, z), cupola(x, y, z, ...)
# EDGES (polylines of (x, y) points; corners share one post)
#   fence(pts, kind='picket'|'rail', ...), gate(x, y, rot, ...), hedge(pts, ...), stone_wall(pts, ...)
# PLANTS
#   tree(x, y, h, r, fruit, ...), pine(x, y, h, r, tiers, ...), bush(x, y, r, flowers, ...), foliage(masses, ...)
#   flower(x, y, h, col), flower_bed(x0, y0, x1, y1, ...), tuft(x, y), tufts(n, x0, y0, x1, y1, avoid, flowers)
# GROUND AND PROPS
#   paving(x0, y0, x1, y1, ...), stepping_stones(pts), soil(x0, y0, x1, y1), rock(x, y, r)
#   barrel, crate, sack, pot, bench, lamp, cart, hay_bale, churn, well, basket     (x, y, [rot], ...)
import bpy, bmesh, math, random, sys, os, json, subprocess, tempfile, time
from contextlib import contextmanager
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.normpath(os.path.join(HERE, '..', 'img'))
PY = os.environ.get('APPLETOWN_PY', os.path.expanduser('~/.venv/bin/python3'))
SCALE = 3                                             # image pixels per map pixel
PPU = 32 * SCALE * math.sqrt(2)                       # image pixels per Blender unit across the screen
ZPX = 32 * math.sqrt(2) * math.cos(math.radians(30))  # map pixels per unit of height (39.19)
SAMPLES = int(os.environ.get('APPLETOWN_SAMPLES', 160))
KEY = Vector((-.55, .22, 1.0)).normalized()           # direction TO the key sun, game coordinates
WASH = Vector((-.25, 1.0, .5)).normalized()           # shadowless warm wash that lights the left wall
FILL = Vector((1.0, .25, .55)).normalized()           # shadowless cool fill that keeps the right wall readable
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

# ------------------------------------------------------------------------------------------------------------------
# PALETTE (dev/STYLE.md, same names as K.PAL)
# ------------------------------------------------------------------------------------------------------------------
PAL = {
 'roof': dict(terracotta='#e2603a', poppy='#d8433c', honey='#eba53a', straw='#e3ba55', teal='#2fa69a', sky='#5b86cf', plum='#8d5cab',
              moss='#6ea843', rose='#e7799b', cocoa='#8c5a3d', slate='#636a82', verdigris='#5bbba2'),
 'wall': dict(cream='#fff0cc', white='#fbf6ea', butter='#ffdf8a', peach='#ffc79f', pink='#ffb2b9', mint='#bde8c5', sky='#bbe0f5', lilac='#d8c5f2',
              brick='#cf6a4b', brickTan='#dba36c', brickRose='#e08a7a', stone='#cbc3b4', stoneWarm='#dccaa6', stoneBlue='#aab6c8',
              wood='#c98a52', woodDark='#8b5a34', woodPale='#e3b57c', barnRed='#c9432f', boardWhite='#f7f2e4', boardBlue='#6eaadb',
              boardGreen='#78b95a', boardYellow='#f6cf4f', boardTeal='#4fb8ad'),
 'trim': dict(cream='#fff8e6', white='#ffffff', wood='#6b4630', woodLight='#a8743f', iron='#3d4a5c', gold='#f6c453', stone='#e2dccd'),
 'door': dict(red='#e4572e', blue='#2e86c9', green='#3ba55d', yellow='#f2b632', purple='#7c50a6', teal='#17a2a2', wood='#9a6236', pink='#ef6f9a'),
 'ground': dict(grassLight='#9dd858', grass='#7dc845', grassDark='#5fae38', soil='#a8703f', soilDark='#8a5630', soilLight='#c48f58', sand='#f1dc9c',
                dirt='#dbb47c', bank='#d8ba7d', road='#858a9c', roadDark='#6f7488', roadLine='#f6efd6', pavement='#e6dac4', pavementEdge='#c9baa1',
                cobble='#b9b2a6', water1='#84e0f0', water2='#45bfe6', water3='#2b93d3', foam='#ecfdff'),
 'leaf': dict(light='#a9df57', mid='#6fbf3d', dark='#3f9338', deep='#2c7436', pine='#2f8a57', pineDark='#1f6b4a', hedge='#4f9f3c', autumn='#f09a36',
              blossom='#ff9fc0', trunk='#8b5a34', trunkDark='#6b4226'),
 'accent': dict(sun='#ffd23f', poppy='#ff5a4d', sky='#4db8ff', pink='#ff7fb0', violet='#9b6bdf', white='#fffdf5', gold='#f6c453', orange='#ff9a3c',
                lime='#b6e34a', glow='#ffe9a6'),
}
INK, LIGHT, DARK, SHADOW = '#4a2b22', '#fffbe6', '#2a1a4a', '#1d2340'
FLOWERS = ['accent.poppy', 'accent.sun', 'accent.pink', 'accent.white', 'accent.violet', 'accent.orange']

def C(name, prefer=None):
    "Palette lookup: '#rrggbb', 'group.name', or a bare name (searched in `prefer` first, then every group)."
    if name.startswith('#'): return name
    if '.' in name:
        g, n = name.split('.', 1); return PAL[g][n]
    for g in ([prefer] if prefer else []) + list(PAL):
        if name in PAL[g]: return PAL[g][name]
    raise KeyError('no colour named ' + name)
def _rgb(h): h = C(h).lstrip('#'); return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
def _hex(c): return '#%02x%02x%02x' % tuple(max(0, min(255, round(v * 255))) for v in c)
def mix(a, b, t): a, b = _rgb(a), _rgb(b); return _hex([a[i] + (b[i] - a[i]) * t for i in range(3)])
def shade(col, a): return mix(col, LIGHT if a > 0 else DARK, abs(a))
def _lin(h): return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in _rgb(h))

RNG = random.Random(1)
def seed(n): RNG.seed(n)
def rnd(a=0.0, b=1.0): return RNG.uniform(a, b)
def pick(seq): return seq[RNG.randrange(len(seq))]

# ------------------------------------------------------------------------------------------------------------------
# MATERIALS. Every material: base colour, a little per-piece variation (each separate piece of mesh gets its own tone),
# soft mottling, and ambient occlusion mixed in as a violet darkening so corners and crevices are rich, never grey.
# ------------------------------------------------------------------------------------------------------------------
KINDS = {  # rough, var (per-piece value), hue (per-piece hue), noise (mottling), nscale, ao strength
 'paint':    dict(rough=.55, var=.035, hue=.0, noise=.03, nscale=9, ao=.75),
 'plaster':  dict(rough=.9, var=.0, hue=.0, noise=.055, nscale=5, ao=.8),
 'wood':     dict(rough=.75, var=.10, hue=.012, noise=.08, nscale=14, ao=.8),
 'board':    dict(rough=.7, var=.075, hue=.008, noise=.05, nscale=14, ao=.8),
 'roof':     dict(rough=.62, var=.15, hue=.016, noise=.05, nscale=20, ao=.7),
 'brick':    dict(rough=.85, var=.0, hue=.0, noise=.05, nscale=30, ao=.8, tex='brick', bw=.15, bh=.062, mortar=.012),
 'stonewall': dict(rough=.9, var=.0, hue=.0, noise=.07, nscale=18, ao=.8, tex='brick', bw=.24, bh=.115, mortar=.014),
 'stone':    dict(rough=.9, var=.09, hue=.01, noise=.08, nscale=10, ao=.8),
 'metal':    dict(rough=.38, var=.03, hue=.0, noise=.03, nscale=8, ao=.7, metallic=.55),
 'leaf':     dict(rough=.85, var=.13, hue=-.03, noise=.07, nscale=11, ao=.85),
 'soil':     dict(rough=1, var=.08, hue=.0, noise=.16, nscale=22, ao=.6),
 'straw':    dict(rough=.9, var=.10, hue=.012, noise=.10, nscale=26, ao=.8),
 'cloth':    dict(rough=.9, var=.04, hue=.0, noise=.03, nscale=8, ao=.7),
 'fruit':    dict(rough=.28, var=.06, hue=.012, noise=.0, nscale=1, ao=.5),
 'flower':   dict(rough=.6, var=.08, hue=.012, noise=.0, nscale=1, ao=.4),
 'glass':    dict(glass=('#62aee0', '#c8efff'), glow=.62),
 'glasslit': dict(glass=('#ffc64a', '#fff3b0'), glow=1.0),
 'water':    dict(glass=('#2b93d3', '#84e0f0'), glow=.5),
 'emit':     dict(emit=1),
}
MATS = {}
def _matkey(spec):
    if spec in MATS: return spec
    kind, col = spec.split(':', 1) if ':' in spec else ('paint', spec)
    if KINDS[kind].get('glass'): col = '#ffffff'
    MATS[spec] = _build_mat(spec, kind, C(col, {'roof': 'roof', 'leaf': 'leaf', 'plaster': 'wall', 'brick': 'wall', 'board': 'wall'}.get(kind)))
    return spec

def _build_mat(name, kind, hexcol):
    p = KINDS[kind]; m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links
    bsdf = N['Principled BSDF']; out = N['Material Output']
    def node(t, **kw):
        n = N.new(t)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def math_(op, a, b=None):
        n = node('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    def rgb(c):
        n = node('ShaderNodeRGB'); n.outputs[0].default_value = (*c, 1); return n.outputs[0]
    def mixc(fac, a, b, blend='MIX'):
        n = node('ShaderNodeMixRGB', blend_type=blend)
        for i, v in enumerate((fac, a, b)):
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            elif isinstance(v, tuple): n.inputs[i].default_value = (*v, 1)
            else: L.new(v, n.inputs[i])
        return n.outputs[0]
    if p.get('emit'):
        e = node('ShaderNodeEmission'); e.inputs[0].default_value = (*_lin(hexcol), 1); L.new(e.outputs[0], out.inputs[0]); return m
    if p.get('glass'):
        uv = node('ShaderNodeTexCoord').outputs['UV']; sep = node('ShaderNodeSeparateXYZ'); L.new(uv, sep.inputs[0]); u, v = sep.outputs[0], sep.outputs[1]
        g = mixc(v, _lin(p['glass'][0]), _lin(p['glass'][1]))
        s = math_('SUBTRACT', u, math_('MULTIPLY', v, .55))
        st = math_('ADD', math_('LESS_THAN', math_('ABSOLUTE', math_('SUBTRACT', s, .12)), .085), math_('LESS_THAN', math_('ABSOLUTE', math_('SUBTRACT', s, .36)), .035))
        g = mixc(math_('MULTIPLY', st, .5), g, (1, 1, 1))
        L.new(mixc(1, g, (.3, .3, .34), 'MULTIPLY'), bsdf.inputs['Base Color']); bsdf.inputs['Roughness'].default_value = .25
        L.new(g, bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = p['glow']; return m
    geo = node('ShaderNodeNewGeometry'); isl = geo.outputs['Random Per Island']; pos = geo.outputs['Position']
    base = rgb(_lin(hexcol))
    if p.get('tex') == 'brick':
        sep = node('ShaderNodeSeparateXYZ'); L.new(pos, sep.inputs[0]); cmb = node('ShaderNodeCombineXYZ')
        L.new(math_('ADD', sep.outputs[0], sep.outputs[1]), cmb.inputs[0]); L.new(sep.outputs[2], cmb.inputs[1])
        bt = node('ShaderNodeTexBrick'); bt.offset = .5; L.new(cmb.outputs[0], bt.inputs['Vector'])
        bt.inputs['Color1'].default_value = (*_lin(shade(hexcol, .06)), 1); bt.inputs['Color2'].default_value = (*_lin(shade(hexcol, -.13)), 1)
        bt.inputs['Mortar'].default_value = (*_lin(mix(shade(hexcol, .45), '#e9dcc4', .5)), 1); bt.inputs['Scale'].default_value = 1
        bt.inputs['Mortar Size'].default_value = p['mortar']; bt.inputs['Mortar Smooth'].default_value = .0; bt.inputs['Bias'].default_value = 0
        bt.inputs['Brick Width'].default_value = p['bw']; bt.inputs['Row Height'].default_value = p['bh']; base = bt.outputs['Color']
    val = 1.0
    if p['var']:
        mr = node('ShaderNodeMapRange'); L.new(isl, mr.inputs[0]); mr.inputs[3].default_value = 1 - p['var']; mr.inputs[4].default_value = 1 + p['var']; val = mr.outputs[0]
    if p['noise']:
        nz = node('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = p['nscale']; nz.inputs['Detail'].default_value = 2; L.new(pos, nz.inputs['Vector'])
        mr = node('ShaderNodeMapRange'); L.new(nz.outputs['Fac'], mr.inputs[0]); mr.inputs[1].default_value = .3; mr.inputs[2].default_value = .7
        mr.inputs[3].default_value = 1 - p['noise']; mr.inputs[4].default_value = 1 + p['noise']; val = math_('MULTIPLY', val, mr.outputs[0])
    hsv = node('ShaderNodeHueSaturation'); L.new(base, hsv.inputs['Color'])
    if not isinstance(val, float): L.new(val, hsv.inputs['Value'])
    if p['hue']:
        mr = node('ShaderNodeMapRange'); L.new(isl, mr.inputs[0]); mr.inputs[3].default_value = .5 - p['hue']; mr.inputs[4].default_value = .5 + p['hue']; L.new(mr.outputs[0], hsv.inputs['Hue'])
    col = hsv.outputs[0]
    ao = node('ShaderNodeAmbientOcclusion'); ao.samples = 4; ao.inputs['Distance'].default_value = .28
    dark = mixc(1, col, (.50, .40, .66), 'MULTIPLY')
    f = math_('MULTIPLY', math_('SUBTRACT', 1, math_('POWER', ao.outputs['AO'], 1.6)), p['ao'])
    L.new(mixc(f, col, dark), bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = p['rough']; bsdf.inputs['Metallic'].default_value = p.get('metallic', 0)
    bsdf.inputs['Specular IOR Level'].default_value = .35
    return m

# ------------------------------------------------------------------------------------------------------------------
# GEOMETRY CORE: everything is baked into a few big meshes (one per material), in game coordinates.
# ------------------------------------------------------------------------------------------------------------------
_M = [Matrix.Identity(4)]
_B = {}
POINTS = {}

@contextmanager
def at(x=0, y=0, z=0, rot=0, s=1):
    _M.append(_M[-1] @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Scale(s, 4))
    try: yield
    finally: _M.pop()

def mark(name, x, y, z):
    "Name a point in the current frame; render_sprite records where it lands in the image."
    POINTS[name] = tuple(_M[-1] @ Vector((x, y, z)))

def _raw(verts, faces, mat, smooth=False, uvs=None):
    b = _B.setdefault((_matkey(mat), smooth), {'v': [], 'f': [], 'uv': []}); M = _M[-1]; n = len(b['v'])
    b['v'].extend(tuple(M @ Vector(v)) for v in verts); b['f'].extend(tuple(n + i for i in f) for f in faces)
    b['uv'].extend(uvs if uvs else [None] * len(faces))
def _emit(bm, mat, smooth=False, fix=False):
    if fix: bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.verts.index_update(); _raw([v.co for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], mat, smooth); bm.free()
def _mesh(verts, faces, mat, smooth=False):
    bm = bmesh.new(); vs = [bm.verts.new(v) for v in verts]
    for f in faces:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    _emit(bm, mat, smooth, True)

def mesh(verts, faces, mat, smooth=False):
    "Any mesh from points and faces (lists of point indices); face directions are fixed for you."
    _mesh(verts, faces, mat, smooth)

def box(x, y, z, sx, sy, sz, mat, bev=.012, rot=0):
    "Beveled box centred on (x, y), standing on z."
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((x, y, z + sz / 2)) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1)))
    bev = min(bev, min(sx, sy, sz) * .3)
    if bev > .002: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, offset_type='OFFSET', segments=1, profile=.5, affect='EDGES')
    _emit(bm, mat)
def cyl(x, y, z, r, h, mat, r2=None, n=14, smooth=True):
    "Cylinder (or frustum, or cone with r2=0) standing on z."
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=Matrix.Translation((x, y, z + h / 2)))
    _emit(bm, mat, smooth)
def ball(x, y, z, r, mat, sx=1, sy=1, sz=1, sub=2, jit=0, smooth=True):
    "Sphere centred on (x, y, z); sx, sy, sz squash it, jit makes it lumpy."
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    if jit:
        for v in bm.verts: v.co *= 1 + rnd(-jit, jit)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1)), verts=bm.verts[:])
    _emit(bm, mat, smooth)
def limb(p0, p1, r0, r1, mat, n=8, smooth=True):
    "Tapered round bar from p0 (radius r0) to p1 (radius r1)."
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
    if d.length < 1e-6: return
    m = Matrix.Translation((p0 + p1) / 2) @ Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r0, radius2=r1, depth=d.length, matrix=m); _emit(bm, mat, smooth)
def prism(poly, vec, mat):
    "A flat polygon (list of 3D points) pushed along `vec`."
    poly = [Vector(p) for p in poly]; vec = Vector(vec); n = len(poly)
    _mesh(poly + [p + vec for p in poly], [list(range(n)), list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], mat)
def slab(poly, th, mat):
    "A flat polygon thickened by `th` along its upward normal (negative: downward)."
    poly = [Vector(p) for p in poly]; nrm = (poly[1] - poly[0]).cross(poly[-1] - poly[0])
    if nrm.length < 1e-9: return
    nrm.normalize(); nrm = -nrm if nrm.z < 0 else nrm; prism(poly, nrm * th, mat)
def quad(p0, p1, p2, p3, mat):
    "One flat face with texture coordinates (0,0) (1,0) (1,1) (0,1): used for glass."
    _raw([p0, p1, p2, p3], [(0, 1, 2, 3)], mat, False, [((0, 0), (1, 0), (1, 1), (0, 1))])

def project(x, y, z=0):
    "The contract's projection at SCALE: image pixels relative to the footprint's north corner."
    return ((x - y) * 32 * SCALE, (x + y) * 16 * SCALE - z * ZPX * SCALE)

# ------------------------------------------------------------------------------------------------------------------
# SCENE, CAMERA, LIGHT, EXPORT
# ------------------------------------------------------------------------------------------------------------------
def _g2b(v): return Vector((v[0], -v[1], v[2]))
def reset(s=1):
    "Start an empty scene with the game's camera angle, lights, world and render settings."
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); _B.clear(); POINTS.clear(); del _M[1:]; seed(s)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles
    cy.device = 'CPU'; cy.samples = SAMPLES; cy.use_denoising = False; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .01; cy.adaptive_min_samples = 64
    cy.max_bounces = 3; cy.diffuse_bounces = 2; cy.glossy_bounces = 1; cy.transmission_bounces = 0; cy.transparent_max_bounces = 2
    cy.sample_clamp_indirect = 2.5; cy.sample_clamp_direct = 0; cy.caustics_reflective = False; cy.caustics_refractive = False
    cy.pixel_filter_type = 'BLACKMAN_HARRIS'; cy.filter_width = 1.3
    sc.render.threads_mode = 'FIXED'; sc.render.threads = 6; sc.render.film_transparent = True; sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '8'; sc.render.image_settings.compression = 15
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.view_settings.exposure = 0; sc.view_settings.gamma = 1
    def sun(name, to, strength, col, angle, shadow):
        l = bpy.data.lights.new(name, 'SUN'); l.energy = strength * math.pi; l.color = col; l.angle = math.radians(angle); l.cycles.cast_shadow = shadow
        o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.rotation_euler = (-_g2b(to)).to_track_quat('-Z', 'Y').to_euler()
    sun('key', KEY, .62, (1, .93, .78), 5, True)       # warm sun, upper left: lights tops, throws the short soft shadow down-right
    sun('wash', WASH, .50, (1, .92, .78), 20, False)   # lights the left wall
    sun('fill', FILL, .23, (.76, .72, 1), 20, False)   # cool light on the right wall
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links
    tc = N.new('ShaderNodeTexCoord'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], sp.inputs[0])
    mr = N.new('ShaderNodeMapRange'); L.new(sp.outputs[2], mr.inputs[0]); mr.inputs[1].default_value = -.25; mr.inputs[2].default_value = .2
    mx = N.new('ShaderNodeMixRGB'); L.new(mr.outputs[0], mx.inputs[0]); mx.inputs[1].default_value = (.56, .47, .32, 1); mx.inputs[2].default_value = (.67, .65, .93, 1)
    L.new(mx.outputs[0], N['Background'].inputs[0]); N['Background'].inputs[1].default_value = .62   # sky above, a hint of green bounce below
    return sc

def _finalize():
    sc = bpy.context.scene; pts = []
    for (key, smooth), b in _B.items():
        if not b['f']: continue
        me = bpy.data.meshes.new(key); me.from_pydata([(v[0], -v[1], v[2]) for v in b['v']], [], [f[::-1] for f in b['f']]); me.update()
        if smooth:
            me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(50)
        if any(b['uv']):
            lay = me.uv_layers.new(name='UVMap')
            for poly, uv in zip(me.polygons, b['uv']):
                if uv:
                    for li, c in zip(poly.loop_indices, uv[::-1]): lay.data[li].uv = c
        me.materials.append(MATS[key]); o = bpy.data.objects.new(key, me); sc.collection.objects.link(o); pts.extend(b['v'])
    return pts

def render_sprite(name, fw, fh, points=None, variant=0, dev=False, raw=False):
    """Render the model as sprite `name` (variant n) for a fw x fh footprint whose north corner is the model's (0, 0, 0).
    points: {'smoke': (x, y, z), ...} in game coordinates, added to those named with mark().
    dev: a test picture, listed in sprites.json but not installed as art. raw: no colour grade (calibration)."""
    t0 = time.time(); sc = bpy.context.scene; pts = _finalize()
    # frame: everything the model and its shadow can cover, in image pixels relative to the north corner
    sx, sy = -KEY.x / KEY.z, -KEY.y / KEY.z; xs, ys = [], []
    for v in pts:
        X, Y = project(*v); xs.append(X); ys.append(Y)
        if v[2] > .02: X, Y = project(v[0] + v[2] * sx, v[1] + v[2] * sy, 0); xs.append(X); ys.append(Y)
    pad = 16; fx0, fy0 = math.floor(min(xs)) - pad, math.floor(min(ys)) - pad; W, H = math.ceil(max(xs)) + pad - fx0, math.ceil(max(ys)) + pad - fy0
    sc.render.resolution_x, sc.render.resolution_y = W, H
    cx, cy = fx0 + W / 2, fy0 + H / 2; u, v = cx / (32 * SCALE), cy / (16 * SCALE); tx, ty = (u + v) / 2, (v - u) / 2
    cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = max(W, H) / PPU; cam.clip_start = 1; cam.clip_end = 300
    co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co; co.rotation_euler = (math.radians(60), 0, math.radians(45))
    look = Vector((-math.cos(math.radians(30)) * math.sqrt(.5), math.cos(math.radians(30)) * math.sqrt(.5), -.5)); co.location = Vector((tx, -ty, 0)) - look * 100
    # the ground only catches shadow
    me = bpy.data.meshes.new('ground'); r = 60; me.from_pydata([(-r, -r, 0), (r, -r, 0), (r, r, 0), (-r, r, 0)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new('ground', me)
    sc.collection.objects.link(g); g.is_shadow_catcher = True; g.location = (0, 0, -.0015)
    gm = bpy.data.materials.new('ground'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*_lin('#7dc845'), 1); me.materials.append(gm)
    tmp = tempfile.mkdtemp(prefix='appletown_'); png = os.path.join(tmp, 'r.png'); sc.render.filepath = png
    bpy.ops.render.render(write_still=True)
    allp = dict(POINTS); allp.update(points or {})
    meta = dict(type=name, variant=variant, w=fw, h=fh, scale=SCALE, zpx=ZPX, png=png, img=IMG, anchor=[-fx0, -fy0], dev=dev, raw=raw,
                points={k: [round(project(*p)[0] - fx0, 1), round(project(*p)[1] - fy0, 1)] for k, p in allp.items()}, seconds=round(time.time() - t0, 1))
    mj = os.path.join(tmp, 'meta.json'); json.dump(meta, open(mj, 'w'))
    r = subprocess.run([PY, os.path.join(HERE, 'post.py'), mj], capture_output=True, text=True)
    print('SPRITE %s_%d  %dx%d  render %.1fs  %s %s' % (name, variant, W, H, time.time() - t0, r.stdout.strip(), r.stderr.strip()[-600:]), flush=True)
    if r.returncode: raise SystemExit('post.py failed')

def run(**types):
    """Main entry of a building script: run(cottage=(2, 2, 3, build_cottage), ...). Each value is (footprint w, footprint h,
    number of variants, fn); fn(variant) builds the model and may return a dict of named points.
    Command line after `--`: nothing = every type and variant; `cottage` = all its variants; `cottage 1` = that one."""
    want = ARGS[0] if ARGS else None; wv = int(ARGS[1]) if len(ARGS) > 1 else None
    for name, (w, h, n, fn) in types.items():
        if want and want != name: continue
        for v in range(n):
            if wv is not None and wv != v: continue
            reset(1000 + v * 77 + sum(map(ord, name))); pts = fn(v); render_sprite(name, w, h, pts, v)

# ------------------------------------------------------------------------------------------------------------------
# WALLS
# ------------------------------------------------------------------------------------------------------------------
class Body:
    "A wall block: x0..x1, y0..y1, z0..z1. Its 'L' wall is the plane y = y1, its 'R' wall the plane x = x1."
    def __init__(s, x0, y0, x1, y1, z0, z1, mat='plaster:wall.cream'):
        s.x0, s.y0, s.x1, s.y1, s.z0, s.z1, s.mat = x0, y0, x1, y1, z0, z1, mat
        s.rect = (x0, y0, x1, y1); s.cx, s.cy, s.w, s.d, s.h = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, z1 - z0
    def length(s, wall): return s.w if wall == 'L' else s.d

@contextmanager
def on(body, wall, u=0, z=0):
    "Local frame on a wall: origin on the wall's surface, `u` tiles from its screen-left end and `z` above the body's floor; x along the wall (screen-left to right), y outward, z up."
    if wall == 'L': cm = at(body.x0 + u, body.y1, body.z0 + z)
    else: cm = at(body.x1, body.y1 - u, body.z0 + z, rot=-90)
    with cm: yield

def walls(x0, y0, x1, y1, h, mat='plaster:wall.cream', z=0, style='plain', base='stone:trim.stone', base_h=.09, trim='paint:trim.cream', corner=.06, plate=.05, beam='wood:trim.wood'):
    """Wall block. style 'plain' uses the material as it is (plaster, brick, stonewall); 'board' adds upright boards and
    'siding' overlapping clapboards as real geometry on the two visible walls; 'timber' adds dark beams over plaster.
    base/trim/corner/plate set to None or 0 leave that part out. Returns the Body used by window(), door() and the roofs."""
    b = Body(x0, y0, x1, y1, z, z + h, mat); col = mat.split(':', 1)[1]
    core = mat if style in ('plain', 'timber') else 'paint:' + shade(C(col, 'wall'), -.38)
    box(b.cx, b.cy, z, b.w, b.d, h, core, .004)
    for wall in 'LR':
        n = b.length(wall)
        with on(b, wall, 0, 0):
            if style == 'board':
                k = max(2, round(n / .115)); bw = n / k
                for i in range(k): box((i + .5) * bw, .008, base_h * .6, bw - .012, .03, h - base_h * .6, mat, .006)
            elif style == 'siding':
                k = max(2, round((h - base_h) / .085)); sh = (h - base_h) / k
                for i in range(k):
                    z0 = base_h + i * sh; prism([(0, 0, z0), (0, .034, z0), (0, .012, z0 + sh + .01), (0, 0, z0 + sh + .01)], (n, 0, 0), mat)
            elif style == 'timber':
                t = .05
                for zz in (base_h, h * .52, h - plate - t): box(n / 2, .006, zz, n, .025, t, beam, .006)
                k = max(2, round(n / .42))
                for i in range(1, k): box(n * i / k, .006, base_h, t, .025, h - base_h - plate, beam, .006)
                for i in (0, k - 1):
                    xa, xb = n * i / k + t / 2, n * (i + 1) / k - t / 2; za, zb = base_h + t, h * .52
                    if i: xa, xb = xb, xa
                    prism([(xa, 0, za), (xa + t * (1 if xb > xa else -1), 0, za), (xb, 0, zb), (xb - t * (1 if xb > xa else -1), 0, zb)], (0, .022, 0), beam)
    if base and base_h: box(b.cx, b.cy, z, b.w + .05, b.d + .05, base_h, base, .012)
    if trim and corner:
        cz = z + (base_h if base else 0)
        for cx_, cy_ in ((x0, y1), (x1, y1), (x1, y0)): box(cx_, cy_, cz, corner + .035, corner + .035, z + h - cz, trim if style != 'timber' else beam, .008)
    if trim and plate: box(b.cx, b.cy, z + h - plate, b.w + .045, b.d + .045, plate, trim if style != 'timber' else beam, .008)
    return b

def window(body, wall, u, z, w=.3, h=.36, frame='paint:trim.cream', shutters=None, flowerbox=None, awning=None, lit=False, bars=(1, 1), sill='stone:trim.stone'):
    """Window centred `u` along the wall with its glass starting `z` above the floor. shutters: colour or None;
    flowerbox: True or a list of flower colours; awning: colour (striped with white); lit: lamp-lit glass; bars: (upright, level) glazing bars."""
    f, d = .04, .06
    with on(body, wall, u, z):
        for sx in (-1, 1): box(sx * (w / 2 + f / 2), d / 2 - .01, -f, f, d, h + 2 * f, frame, .008)
        box(0, d / 2 - .01, -f, w, d, f, frame, .008); box(0, d / 2 - .01, h, w, d, f, frame, .008)
        box(0, .015, 0, w, .02, h, 'paint:' + shade('#62aee0', -.5), 0)
        quad((-w / 2, .03, 0), (w / 2, .03, 0), (w / 2, .03, h), (-w / 2, .03, h), 'glasslit:x' if lit else 'glass:x')
        for i in range(bars[0]): box(-w / 2 + w * (i + 1) / (bars[0] + 1), .036, 0, .018, .012, h, frame, 0)
        for i in range(bars[1]): box(0, .036, h * (i + 1) / (bars[1] + 1) - .009, w, .012, .018, frame, 0)
        if sill: box(0, .05, -f - .03, w + 2 * f + .05, .1, .034, sill, .008)
        if shutters:
            sw = w * .44; m = 'board:' + C(shutters, 'door')
            for sx in (-1, 1):
                x = sx * (w / 2 + f + sw / 2 + .006); box(x, .02, -f * .6, sw, .028, h + f * 1.2, m, .006)
                for i in range(5): box(x, .038, -f * .6 + (h + f * 1.2) * (i + .5) / 5 - .012, sw - .035, .012, .024, m, .004)
        if flowerbox:
            cols = flowerbox if isinstance(flowerbox, (list, tuple)) else FLOWERS[:4]; zt = -f - .03
            box(0, .105, zt - .085, w + .12, .1, .085, 'wood:trim.woodLight', .01)
            n = max(4, round((w + .1) / .045))
            for i in range(n):
                x = -(w + .08) / 2 + (w + .08) * (i + .5) / n
                ball(x + rnd(-.01, .01), .1 + rnd(-.02, .03), zt + rnd(.0, .02), rnd(.028, .04), 'leaf:' + pick(['leaf.mid', 'leaf.dark', 'leaf.light']), sub=1, jit=.12)
                if i % 5 == 2: ball(x, .16, zt - .03 - rnd(0, .03), .028, 'leaf:leaf.mid', sub=1, jit=.12)
            for i in range(n):
                x = -(w + .08) / 2 + (w + .08) * (i + .5) / n
                ball(x + rnd(-.012, .012), .1 + rnd(-.025, .045), zt + rnd(.03, .055), rnd(.02, .028), 'flower:' + C(cols[i % len(cols)]), sub=1)
        if awning:
            aw = w + .22; n = 6; zt, zb, dep = h + f + .17, h + f + .03, .27
            for i in range(n):
                xa, xb = -aw / 2 + aw * i / n, -aw / 2 + aw * (i + 1) / n; m = 'cloth:' + (C(awning, 'accent') if i % 2 == 0 else C('accent.white'))
                prism([(xa, 0, zt), (xb, 0, zt), (xb, dep, zb), (xa, dep, zb)], (0, 0, -.018), m)
                prism([(xa, dep, zb), (xb, dep, zb), (xb, dep, zb - .05), ((xa + xb) / 2, dep, zb - .065), (xa, dep, zb - .05)], (0, -.012, 0), m)
            for sx in (-1, 1): limb((sx * aw / 2, 0, zb - .06), (sx * aw / 2, dep - .01, zb - .01), .008, .008, 'metal:trim.iron', 5)

def door(body, wall, u, w=.3, h=.5, col='door.blue', frame='paint:trim.cream', steps=1, porch=None, porch_col='terracotta', lamp=False, glass=False, double=False, name='door', step='stone:trim.stone'):
    """Door centred `u` along the wall: frame, panelled leaf, knob, steps. porch: None, 'gable' (little tiled roof on two
    posts) or 'hood' (a sloping board on brackets). glass: a pane in the upper part. double: two leaves. Marks `name` on the ground in front."""
    f, d = .045, .06; z0 = steps * .045; m = 'board:' + C(col, 'door')
    with on(body, wall, u, 0):
        for i in range(steps): box(0, .08 + .09 * i, 0, w + .16 + .07 * i, .16, (steps - i) * .045, step, .01)
        for sx in (-1, 1): box(sx * (w / 2 + f / 2), d / 2 - .01, z0, f, d, h + f, frame, .008)
        box(0, d / 2 - .01, z0 + h, w, d, f, frame, .008)
        box(0, .016, z0, w, .024, h, m, .004)
        leaves = [(-w / 4, w / 2), (w / 4, w / 2)] if double else [(0, w)]
        for lx, lw in leaves:
            pw = lw - .075
            box(lx, .032, z0 + .04, pw, .012, h * .36, m, .005)
            if glass: quad((lx - pw / 2, .034, z0 + h * .52), (lx + pw / 2, .034, z0 + h * .52), (lx + pw / 2, .034, z0 + h - .045), (lx - pw / 2, .034, z0 + h - .045), 'glass:x')
            else:
                for k in range(2 if lw > .2 else 1):
                    px = lx + (k - .5) * pw / 2 if lw > .2 else lx; box(px, .032, z0 + h * .5, (pw / 2 - .02) if lw > .2 else pw, .012, h * .42, m, .005)
        if double: box(0, .034, z0, .012, .012, h, 'paint:' + shade(C(col, 'door'), -.3), 0)
        for kx in ([-.03, .03] if double else [w * .32]): ball(kx, .05, z0 + h * .45, .018, 'metal:trim.gold', sub=1)
        if lamp:
            box(w / 2 + f + .07, .03, z0 + h * .78, .03, .05, .02, 'metal:trim.iron', .004); box(w / 2 + f + .07, .05, z0 + h * .62, .05, .05, .075, 'glasslit:x', .006)
            cyl(w / 2 + f + .07, .05, z0 + h * .62 + .075, .045, .03, 'metal:trim.iron', 0, 4)
        if porch == 'gable':
            pz = z0 + h + f + .03; pw, pd = w + .3, .36
            for sx in (-1, 1): box(sx * (pw / 2 - .03), pd - .04, 0, .04, .04, pz, frame, .006)
            roof_gable(Body(-pw / 2, 0, pw / 2, pd, 0, pz), rise=.13, axis='y', over=.04, over_end=.03, col=porch_col, wall=frame, ridge=.025)
        elif porch == 'hood':
            pz = z0 + h + f + .02; pw, pd = w + .26, .24
            prism([(-pw / 2, 0, pz + .13), (pw / 2, 0, pz + .13), (pw / 2, pd, pz), (-pw / 2, pd, pz)], (0, 0, -.03), 'roof:' + C(porch_col, 'roof'))
            for sx in (-1, 1): limb((sx * (pw / 2 - .04), 0, pz - .14), (sx * (pw / 2 - .04), pd - .04, pz - .02), .014, .014, 'wood:trim.wood', 5)
        mark(name, 0, .3, 0)

def barn_door(body, wall, u, z=None, w=.8, h=.66, col='wall.barnRed', trim='paint:wall.boardWhite', ramp=True, name='door'):
    "Double plank doors with a frame and cross braces in the trim colour; z: height above the floor (default: on the base, with a ramp). Marks `name`."
    m = 'board:' + C(col, 'wall'); loft = z is not None; z = .1 if z is None else z; t = .045
    with on(body, wall, u, z):
        box(0, .02, 0, w + .02, .03, h, 'paint:' + shade(C(col, 'wall'), -.45), .0)
        for sx in (-1, 1):
            lw = w / 2 - .008; cx = sx * w / 4; n = max(2, round(lw / .1))
            for i in range(n): box(cx - lw / 2 + lw * (i + .5) / n, .034, 0, lw / n - .008, .022, h, m, .004)
            for xx in (cx - lw / 2 + t / 2, cx + lw / 2 - t / 2): box(xx, .052, 0, t, .018, h, trim, .004)
            for zz in (0, h - t): box(cx, .052, zz, lw - 2 * t, .018, t, trim, .004)
            xa, xb = cx - lw / 2 + t, cx + lw / 2 - t
            for p, q in ((xa, xb), (xb, xa)):
                dx = t * .8 * (1 if q > p else -1); prism([(p, .046, t), (p + dx, .046, t), (q, .046, h - t), (q - dx, .046, h - t)], (0, .016, 0), trim)
            box(sx * .035, .066, h * .45, .016, .014, .1, 'metal:trim.iron', .003)
        box(0, .03, h, w + .14, .05, .06, trim, .008)
        for sx in (-1, 1): box(sx * (w / 2 + .04), .03, 0, .06, .05, h, trim, .008)
        if ramp and not loft: prism([(-w / 2 - .04, 0, 0), (-w / 2 - .04, 0, -z), (-w / 2 - .04, .34, -z)], (w + .08, 0, 0), 'wood:wall.woodPale')
        mark(name, 0, .35 if not loft else .06, -z if not loft else 0)

def icon(name, s=.16, mat=None):
    "A small emblem made of geometry, facing local +y, centred on the local origin (x across, z up), about `s` tall."
    k = s / .16; fl = .35
    with at(0, 0, 0, s=k):
        if name == 'apple':
            ball(0, .012, -.008, .062, 'fruit:#e2362f', sy=fl, sub=2); limb((0, .012, .045), (.012, .012, .08), .008, .006, 'wood:trim.wood', 5); ball(.035, .012, .068, .026, 'leaf:leaf.mid', sy=fl, sz=.6, sub=1)
        elif name == 'loaf':
            ball(0, .012, 0, .075, 'paint:#d99a4e', sy=fl, sz=.62, sub=2)
            for i in (-1, 0, 1): box(i * .035, .034, -.012, .012, .008, .04, 'paint:#f3d9a0', .002, 0)
        elif name == 'bottle':
            cyl(0, .012, -.07, .034, .09, 'paint:#fdfaf0', n=10); cyl(0, .012, .02, .034, .03, 'paint:#fdfaf0', .016, 10); cyl(0, .012, .05, .016, .025, 'paint:#fdfaf0', n=8); cyl(0, .012, .075, .02, .012, 'paint:accent.sky', n=8)
        elif name == 'star':
            pts = [(math.sin(i * math.pi / 5) * (.075 if i % 2 == 0 else .032), 0, math.cos(i * math.pi / 5) * (.075 if i % 2 == 0 else .032)) for i in range(10)]
            for i in range(10): prism([(0, 0, 0), pts[i], pts[(i + 1) % 10]], (0, .022, 0), mat or 'paint:accent.sun')
        elif name == 'cross':
            box(0, .012, -.07, .045, .02, .14, mat or 'paint:accent.poppy', .004); box(0, .012, -.0225, .14, .02, .045, mat or 'paint:accent.poppy', .004)
        elif name == 'wheat':
            limb((0, .012, -.075), (0, .012, .03), .006, .005, 'straw:roof.honey', 5)
            for i in range(4):
                for sx in (-1, 1): ball(sx * .02, .012, -.01 + i * .024, .017, 'straw:roof.honey', sx=.8, sy=.5, sz=1.3, sub=1)
            ball(0, .012, .085, .017, 'straw:roof.honey', sy=.5, sz=1.4, sub=1)
        elif name == 'egg': ball(0, .012, 0, .06, 'paint:#fff6e0', sx=.82, sy=fl, sz=1.08, sub=2)
        elif name == 'cheese':
            prism([(-.075, 0, -.045), (.075, 0, -.045), (.075, 0, .03), (-.075, 0, .06)], (0, .024, 0), 'paint:#f6c443')
            for x, z in ((-.03, .0), (.03, -.015)): ball(x, .024, z, .014, 'paint:#d99a2a', sy=.3, sub=1)
        elif name == 'yarn':
            ball(0, .012, 0, .065, mat or 'cloth:accent.pink', sy=fl, sub=2)
            for a in (-25, 20): limb((-.06 * math.cos(math.radians(a)), .03, -.06 * math.sin(math.radians(a))), (.06 * math.cos(math.radians(a)), .03, .06 * math.sin(math.radians(a))), .006, .006, 'cloth:accent.white', 4)
        else:  # flower
            for i in range(6): a = i * math.pi / 3; ball(math.cos(a) * .042, .012, math.sin(a) * .042, .03, mat or 'flower:accent.pink', sy=fl, sub=1)
            ball(0, .018, 0, .026, 'flower:accent.sun', sy=fl, sub=1)

def sign_board(body, wall, u, z, icon_name='apple', w=.34, h=.24, col='trim.cream', frame='wood:trim.wood'):
    "A framed board flat on the wall with an emblem."
    with on(body, wall, u, z):
        box(0, .02, 0, w + .04, .03, h + .04, frame, .008); box(0, .03, .02, w, .02, h, 'paint:' + C(col), .004)
        with at(0, .04, .02 + h / 2): icon(icon_name, h * .7)

def hanging_sign(body, wall, u, z, icon_name='apple', w=.26, h=.22, col='trim.cream', frame='wood:trim.wood', out=.3, name=None):
    "A sign hanging from an iron bracket that sticks out of the wall; the board is seen edge-on from the wall, face-on from the side."
    with on(body, wall, u, z):
        limb((0, 0, h + .09), (0, out + .03, h + .09), .012, .012, 'metal:trim.iron', 5); limb((0, 0, h - .03), (0, out * .5, h + .09), .008, .008, 'metal:trim.iron', 5)
        for dy in (-w * .3, w * .3): limb((0, out * .55 + dy + .02, h + .09), (0, out * .55 + dy + .02, h + .03), .005, .005, 'metal:trim.iron', 4)
        with at(0, out * .55 + .02, 0, rot=-90):
            box(0, 0, 0, w, .03, h + .03, frame, .008); box(0, 0, .02, w - .04, .042, h - .01, 'paint:' + C(col), .004)
            with at(0, .021, h / 2 + .015): icon(icon_name, h * .68)
            with at(0, -.021, h / 2 + .015, rot=180): icon(icon_name, h * .68)
        if name: mark(name, 0, out * .55, h + .09)

# ------------------------------------------------------------------------------------------------------------------
# ROOFS
# ------------------------------------------------------------------------------------------------------------------
STY = {  # row: course height along the slope; tw: piece width; th: thickness of the stepped lower edge; lap: overlap of courses
 'tile':    dict(row=.125, tw=.1, th=.042, gap=.014, lap=.3),
 'shingle': dict(row=.105, tw=.125, th=.026, gap=.01, lap=.3),
 'slate':   dict(row=.115, tw=.16, th=.02, gap=.008, lap=.25),
 'thatch':  dict(row=.15, tw=.07, th=.07, gap=.0, lap=.45),
 'plank':   dict(row=0, tw=.115, th=.03, gap=.012, lap=0),
 'metal':   dict(row=0, tw=.2, th=.014, gap=.0, lap=0),
}
UNDER = 'paint:#9a7460'
class Roof:
    def __init__(s, zat, ridge_z, ridge): s.zat, s.ridge_z, s.ridge = zat, ridge_z, ridge

def _uvframe(rect, axis):
    x0, y0, x1, y1 = rect
    if axis == 'x': return (lambda u, v, z: Vector((x0 + u, y0 + v, z))), x1 - x0, y1 - y0, (lambda x, y: (x - x0, y - y0))
    return (lambda u, v, z: Vector((x0 + v, y0 + u, z))), y1 - y0, x1 - x0, (lambda x, y: (y - y0, x - x0))

def _tile_face(A, B, B2, A2, mat, style='tile'):
    "Cover the roof plane with eave A-B and top A2-B2 (A2 above A; A2 == B2 for a triangle) with stepped courses of separate pieces."
    st = STY[style]; A, B, B2, A2 = (Vector(p) for p in (A, B, B2, A2)); e = (B - A).normalized(); n = e.cross(A2 - A)
    if n.length < 1e-9: return
    n.normalize(); n = -n if n.z < 0 else n; up = n.cross(e); up = -up if up.dot(A2 - A) < 0 else up
    Ls = (A2 - A).dot(up); Lw = (B - A).length; sl, sr = (A2 - A).dot(e), (B2 - B).dot(e)
    rows = max(1, round(Ls / st['row'])) if st['row'] else 1; g = st['gap']; bm = bmesh.new()
    for i in range(rows):
        t0 = i / rows; t1 = min(1, (i + 1 + st['lap']) / rows); a = min(sl * t0, sl * t1); b = max(Lw + sr * t0, Lw + sr * t1); tw = st['tw']
        s = a - tw * (rnd(.1, .4) if style in ('shingle', 'thatch') else (.5 if i % 2 else 0))
        while s < b:
            wj = tw * (rnd(.8, 1.25) if style in ('shingle', 'thatch', 'slate') else 1); s0, s1 = s + g / 2, s + wj - g / 2; s += wj
            bl, br, tl, tr = max(s0, sl * t0), min(s1, Lw + sr * t0), max(s0, sl * t1), min(s1, Lw + sr * t1)
            if br - bl < .012 and tr - tl < .012: continue
            br, tr = max(br, bl), max(tr, tl); th = st['th'] * rnd(.8, 1.2); dz = rnd(-.008, .008) if st['row'] else 0
            if style == 'thatch': dz = rnd(-.03, .01)
            c = [(bl, t0 * Ls + dz), (br, t0 * Ls + dz), (tr, t1 * Ls), (tl, t1 * Ls)]
            lo = [A + e * p + up * q - n * .012 for p, q in c]; hi = [A + e * p + up * q + n * (th if j < 2 else th * (.3 if st['row'] else 1)) for j, (p, q) in enumerate(c)]
            vs = [bm.verts.new(p) for p in lo + hi]
            for f in ((0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
                try: bm.faces.new([vs[j] for j in f])
                except ValueError: pass
    _emit(bm, mat, False, True)

def _ridge(p0, p1, mat, r=.04, seg=.15):
    "A line of round ridge tiles from p0 to p1."
    p0, p1 = Vector(p0), Vector(p1); n = max(1, round((p1 - p0).length / seg))
    for i in range(n):
        a, b = p0.lerp(p1, i / n), p0.lerp(p1, (i + 1) / n - .012 / max(.05, (p1 - p0).length)); limb(a, b, r * rnd(.92, 1.08), r * rnd(.92, 1.08), mat, 7, False)
def _fascia(p0, p1, inward, mat, hgt=.06, th=.028):
    p0, p1 = Vector(p0), Vector(p1); i = Vector(inward).normalized() * th; d = Vector((0, 0, -hgt)); prism([p0 - d * .15, p0 + d, p0 + d + i, p0 + i - d * .15], p1 - p0, mat)
def _end_boards(P, La, Lc, z1, prof, mat, bw=.115):
    "Upright boards on both end walls of a roof, cut to the roof's profile prof(v)."
    k = max(2, round(Lc / bw)); w = Lc / k
    for ue, sg in ((0, -1), (La, 1)):
        for i in range(k):
            v0, v1 = i * w + .006, (i + 1) * w - .006; out = P(ue + sg * .03, 0, 0) - P(ue, 0, 0); off = P(ue + sg * .008, 0, 0) - P(ue, 0, 0)
            prism([P(ue, v0, z1 - .01) + off, P(ue, v1, z1 - .01) + off, P(ue, v1, prof(v1) - .01) + off, P(ue, v0, prof(v0) - .01) + off], out, mat)

def roof_gable(body, rise=None, axis='x', over=.12, over_end=.1, col='terracotta', style='tile', trim='paint:trim.cream', wall=None, end_boards=False, ridge=.04):
    "Two slopes with the ridge along `axis`; the end walls are filled with `wall` (default: the body's material), optionally boarded."
    P, La, Lc, inv = _uvframe(body.rect, axis); z1 = body.z1; rise = rise or Lc * .45; k = rise / (Lc / 2); ze, zr = z1 - k * over, z1 + rise
    m = 'roof:' + C(col, 'roof'); wall = wall or body.mat; dark = 'roof:' + shade(C(col, 'roof'), -.16)
    for v_e, sg in ((-over, 1), (Lc + over, -1)):
        A, B, A2, B2 = P(-over_end, v_e, ze), P(La + over_end, v_e, ze), P(-over_end, Lc / 2, zr), P(La + over_end, Lc / 2, zr)
        slab([A, B, B2, A2], -.04, UNDER); _tile_face(A, B, B2, A2, m, style)
        if trim:
            _fascia(A, B, P(0, sg, 0) - P(0, 0, 0), trim)
            for ue, so in ((-over_end, 1), (La + over_end, -1)):
                prism([P(ue, v_e, ze + .01), P(ue, Lc / 2, zr + .01), P(ue, Lc / 2, zr - .075), P(ue, v_e, ze - .065)], P(so * .028, 0, 0) - P(0, 0, 0), trim)
    prof = lambda v: z1 + k * (Lc / 2 - abs(v - Lc / 2))
    core = wall if not end_boards else 'paint:' + shade(C(wall.split(':', 1)[1], 'wall'), -.38)
    prism([P(0, 0, z1 - .02), P(0, Lc, z1 - .02), P(0, Lc, z1), P(0, Lc / 2, zr), P(0, 0, z1)], P(La, 0, 0) - P(0, 0, 0), core)
    if end_boards: _end_boards(P, La, Lc, z1, prof, wall)
    if ridge: _ridge(P(-over_end - .015, Lc / 2, zr + .025), P(La + over_end + .015, Lc / 2, zr + .025), dark, ridge)
    return Roof(lambda x, y: prof(inv(x, y)[1]), zr, (tuple(P(0, Lc / 2, zr)), tuple(P(La, Lc / 2, zr))))

def roof_hip(body, rise=None, axis=None, over=.12, col='terracotta', style='tile', trim='paint:trim.cream', ridge=.04):
    "Four slopes of equal pitch; the ridge runs along the longer side (a square body gives a pyramid)."
    axis = axis or ('x' if body.w >= body.d else 'y'); P, La, Lc, inv = _uvframe(body.rect, axis); z1 = body.z1
    if La < Lc: axis = 'y' if axis == 'x' else 'x'; P, La, Lc, inv = _uvframe(body.rect, axis)
    rise = rise or Lc * .42; k = rise / (Lc / 2); ze, zr = z1 - k * over, z1 + rise; h = Lc / 2 + over; m = 'roof:' + C(col, 'roof'); dark = 'roof:' + shade(C(col, 'roof'), -.16)
    c00, c10, c11, c01 = P(-over, -over, ze), P(La + over, -over, ze), P(La + over, Lc + over, ze), P(-over, Lc + over, ze)
    r0, r1 = P(-over + h, Lc / 2, zr), P(La + over - h, Lc / 2, zr)
    for A, B, B2, A2, inw in ((c00, c10, r1, r0, (0, 1)), (c01, c11, r1, r0, (0, -1)), (c10, c11, r1, r1, (-1, 0)), (c00, c01, r0, r0, (1, 0))):
        slab([A, B, B2, A2] if (B2 - A2).length > 1e-6 else [A, B, B2], -.04, UNDER); _tile_face(A, B, B2, A2, m, style)
        if trim: _fascia(A, B, P(inw[0], inw[1], 0) - P(0, 0, 0), trim)
    if ridge:
        for c, r in ((c00, r0), (c01, r0), (c10, r1), (c11, r1)): _ridge(c + Vector((0, 0, .03)), r + Vector((0, 0, .03)), dark, ridge * .9)
        if (r1 - r0).length > .05: _ridge(r0 + Vector((0, 0, .035)), r1 + Vector((0, 0, .035)), dark, ridge)
        else: ball(r0.x, r0.y, zr + .05, ridge * 1.5, dark, sub=1)
    def zat(x, y): u, v = inv(x, y); return z1 + k * max(-over, min(v, Lc - v, u, La - u))
    return Roof(zat, zr, (tuple(r0), tuple(r1)))

def roof_gambrel(body, rise=None, axis='y', over=.12, over_end=.12, col='poppy', style='shingle', trim='paint:trim.cream', wall=None, end_boards=True, knee=(.24, .62), ridge=.04):
    "The barn roof: a steep lower slope and a shallow upper slope each side. knee = (how far in, how far up) as fractions of half-span and rise."
    P, La, Lc, inv = _uvframe(body.rect, axis); z1 = body.z1; rise = rise or Lc * .5; zr = z1 + rise; kv, zk = Lc / 2 * knee[0], z1 + rise * knee[1]
    k1 = (zk - z1) / kv; ze = z1 - min(k1 * over, .16); m = 'roof:' + C(col, 'roof'); wall = wall or body.mat; dark = 'roof:' + shade(C(col, 'roof'), -.16)
    def prof(v):
        v = min(v, Lc - v); return ze + (zk - ze) * (v + over) / (kv + over) if v < kv else zk + (zr - zk) * (v - kv) / (Lc / 2 - kv)
    for sg in (1, -1):
        V = (lambda v: v) if sg == 1 else (lambda v: Lc - v)
        for (va, za), (vb, zb) in (((-over, ze), (kv, zk)), ((kv, zk), (Lc / 2, zr))):
            A, B, A2, B2 = P(-over_end, V(va), za), P(La + over_end, V(va), za), P(-over_end, V(vb), zb), P(La + over_end, V(vb), zb)
            slab([A, B, B2, A2], -.04, UNDER); _tile_face(A, B, B2, A2, m, style)
            if trim:
                for ue, so in ((-over_end, 1), (La + over_end, -1)):
                    prism([P(ue, V(va), za + .012), P(ue, V(vb), zb + .012), P(ue, V(vb), zb - .08), P(ue, V(va), za - .08)], P(so * .03, 0, 0) - P(0, 0, 0), trim)
        if trim: _fascia(P(-over_end, V(-over), ze), P(La + over_end, V(-over), ze), P(0, sg, 0) - P(0, 0, 0), trim)
    core = wall if not end_boards else 'paint:' + shade(C(wall.split(':', 1)[1], 'wall'), -.38)
    prism([P(0, 0, z1 - .02), P(0, Lc, z1 - .02), P(0, Lc, prof(Lc)), P(0, Lc - kv, zk), P(0, Lc / 2, zr), P(0, kv, zk), P(0, 0, prof(0))], P(La, 0, 0) - P(0, 0, 0), core)
    if end_boards: _end_boards(P, La, Lc, z1, lambda v: prof(v) - .02, wall)
    if ridge: _ridge(P(-over_end - .015, Lc / 2, zr + .025), P(La + over_end + .015, Lc / 2, zr + .025), dark, ridge)
    return Roof(lambda x, y: prof(inv(x, y)[1]), zr, (tuple(P(0, Lc / 2, zr)), tuple(P(La, Lc / 2, zr))))

def roof_mansard(body, rise=.42, inset=.2, top=.12, over=.08, col='slate', style='slate', trim='paint:trim.cream'):
    "A steep skirt on all four sides, a trim curb, and a low hipped top."
    x0, y0, x1, y1 = body.rect; z1 = body.z1; ze = z1 - .05; zt = z1 + rise; m = 'roof:' + C(col, 'roof')
    o = [Vector((x0 - over, y0 - over, ze)), Vector((x1 + over, y0 - over, ze)), Vector((x1 + over, y1 + over, ze)), Vector((x0 - over, y1 + over, ze))]
    i = [Vector((x0 + inset, y0 + inset, zt)), Vector((x1 - inset, y0 + inset, zt)), Vector((x1 - inset, y1 - inset, zt)), Vector((x0 + inset, y1 - inset, zt))]
    inw = ((0, 1, 0), (-1, 0, 0), (0, -1, 0), (1, 0, 0))
    for j in range(4):
        A, B, B2, A2 = o[j], o[(j + 1) % 4], i[(j + 1) % 4], i[j]; slab([A, B, B2, A2], -.04, UNDER); _tile_face(A, B, B2, A2, m, style)
        if trim: _fascia(A, B, inw[j], trim)
    inner = Body(x0 + inset, y0 + inset, x1 - inset, y1 - inset, z1, zt)
    if trim: box(inner.cx, inner.cy, zt - .02, inner.w + .07, inner.d + .07, .05, trim, .012)
    box(inner.cx, inner.cy, z1, inner.w, inner.d, rise, UNDER, 0)
    r = roof_hip(Body(inner.x0, inner.y0, inner.x1, inner.y1, z1, zt + .03), rise=top, over=.0, col=col, style=style, trim=None, ridge=.03)
    return Roof(lambda x, y: max(zt, r.zat(x, y)), r.ridge_z, r.ridge)

def roof_flat(body, parapet=.12, th=.07, col='slate', wall=None, trim='paint:trim.stone', over=.03):
    "A flat deck behind a low parapet with a coping."
    x0, y0, x1, y1 = body.rect; z1 = body.z1; wall = wall or body.mat
    box(body.cx, body.cy, z1, body.w - .02, body.d - .02, .03, 'roof:' + C(col, 'roof'), 0)
    for cx, cy, sx, sy in ((body.cx, y0 + th / 2, body.w, th), (body.cx, y1 - th / 2, body.w, th), (x0 + th / 2, body.cy, th, body.d), (x1 - th / 2, body.cy, th, body.d)):
        box(cx, cy, z1, sx + 2 * over * (sx > th), sy + 2 * over * (sy > th), parapet, wall, .006)
        if trim: box(cx, cy, z1 + parapet, sx + (2 * over + .03) * (sx > th) + .03 * (sx <= th), sy + (2 * over + .03) * (sy > th) + .03 * (sy <= th), .03, trim, .008)
    return Roof(lambda x, y: z1 + .03, z1 + parapet + .03, ((x0, body.cy, z1), (x1, body.cy, z1)))

def roof_cone(x, y, z, r, h, col='poppy', rows=None, over=.06, finial=True, n=16):
    "A round pointed roof of stepped rings (towers, silos, kiosks). Returns the tip (x, y, z)."
    m = 'roof:' + C(col, 'roof'); R = r + over; rows = rows or max(3, round(math.hypot(R, h) / .13)); cyl(x, y, z - .03, R * .96, .03, UNDER, n=n)
    for i in range(rows):
        t0, t1 = i / rows, min(1, (i + 1.25) / rows); cyl(x, y, z + h * t0, R * (1 - t0) + .022, h * (t1 - t0), m, max(.004, R * (1 - t1)), n, False)
    if finial: cyl(x, y, z + h - .02, .02, .1, 'metal:trim.gold', .008, 6); ball(x, y, z + h + .09, .028, 'metal:trim.gold', sub=1)
    return (x, y, z + h + (.11 if finial else 0))

def chimney(x, y, z0, z1, w=.2, mat='brick:wall.brick', cap='stone:trim.stone', pot=True, name='smoke'):
    "A chimney stack from z0 (start it inside the roof) to z1, with a cap and a clay pot. Marks its top as `name`; returns the top."
    box(x, y, z0, w, w, z1 - z0, mat, .008); box(x, y, z1 - .02, w + .07, w + .07, .055, cap, .012); top = z1 + .035
    if pot: cyl(x, y, top, .055, .1, 'paint:roof.terracotta', .042, 9); cyl(x, y, top + .1, .05, .018, 'paint:' + shade(C('roof.terracotta'), -.2), n=9); top += .118
    if name: mark(name, x, y, top)
    return (x, y, top)

def dormer(roof, body, wall, u, w=.3, h=.26, col='terracotta', mat=None, frame='paint:trim.cream', depth=.42, lit=False, style='tile'):
    "A little gabled window standing on the roof slope above wall 'L' or 'R', `u` along that wall."
    with on(body, wall, u, 0):
        zs = body.h + .06; d = Body(-w / 2 - .05, -depth, w / 2 + .05, -.1, 0, zs + h + .09, mat or body.mat)
        box(0, (d.y0 + d.y1) / 2, body.h - .1, d.w, d.d, d.z1 - body.h + .1, d.mat, .006)
        window(Body(d.x0, d.y0, d.x1, d.y1, 0, d.z1), 'L', d.w / 2, zs + .045, w - .06, h - .04, frame=frame, lit=lit, sill=None)
        roof_gable(d, rise=.13, axis='y', over=.04, over_end=.04, col=col, style=style, wall=d.mat, ridge=.022, trim=frame)

def weathervane(x, y, z, h=.3, name=None):
    "A rod with a ball and an arrow with a forked tail."
    limb((x, y, z), (x, y, z + h), .01, .007, 'metal:trim.iron', 5); ball(x, y, z + h * .45, .025, 'metal:trim.gold', sub=1)
    with at(x, y, z + h * .78, rot=28):
        limb((-.13, 0, 0), (.13, 0, 0), .007, .007, 'metal:trim.iron', 5)
        prism([(.13, 0, -.03), (.19, 0, 0), (.13, 0, .03)], (0, .008, 0), 'metal:trim.gold'); prism([(-.13, 0, 0), (-.2, 0, .045), (-.17, 0, 0), (-.2, 0, -.045)], (0, .008, 0), 'metal:trim.gold')
    if name: mark(name, x, y, z + h)

def cupola(x, y, z, w=.3, h=.24, col='poppy', mat='board:wall.boardWhite', vane=True, name=None):
    "A small louvred turret for a ridge, with a pyramid roof and (optionally) a weathervane."
    b = walls(x - w / 2, y - w / 2, x + w / 2, y + w / 2, h + .12, mat, z - .12, base=None, corner=.03, plate=.03)
    for wall in 'LR':
        with on(b, wall, w / 2, .16):
            for i in range(4): box(0, .012, i * (h - .1) / 4, w * .55, .02, .028, 'paint:' + shade(C('trim.iron'), .15), .004)
    r = roof_hip(b, rise=w * .55, over=.05, col=col, style='shingle', ridge=.02)
    if vane: weathervane(x, y, r.ridge_z + .02, .26, name)
    return r

# ------------------------------------------------------------------------------------------------------------------
# EDGES: fences, gates, hedges and low walls along polylines of (x, y) points
# ------------------------------------------------------------------------------------------------------------------
def _segments(pts):
    for i in range(len(pts) - 1):
        a, b = Vector((*pts[i], 0)), Vector((*pts[i + 1], 0)); yield a, b, (b - a).length, math.degrees(math.atan2(b.y - a.y, b.x - a.x))

def fence(pts, kind='picket', col=None, h=None, posts=True):
    "kind 'picket': painted pointed pickets on two rails. kind 'rail': wooden posts with two rails. Corners share one post."
    if kind == 'picket':
        m = 'board:' + C(col or 'wall.boardWhite'); h = h or .25
        for a, b, L, rot in _segments(pts):
            n = max(1, round(L / .085)); d = (b - a) / L
            for zz in (h * .3, h * .68): limb(a + Vector((0, 0, zz)), b + Vector((0, 0, zz)), .013, .013, m, 4, False)
            for i in range(n):
                p = a + d * (L * (i + .5) / n); hh = h * rnd(.93, 1.0)
                with at(p.x, p.y, 0, rot): box(0, .012, .02, .05, .016, hh - .05, m, .004); prism([(-.025, .004, hh - .03), (.025, .004, hh - .03), (0, .004, hh + .012)], (0, .016, 0), m)
        if posts:
            for p in pts: box(p[0], p[1], 0, .055, .055, h + .03, m, .008); cyl(p[0], p[1], h + .03, .036, .03, m, .0, 4, False)
    else:
        m = 'wood:' + C(col or 'trim.woodLight'); h = h or .26
        for a, b, L, rot in _segments(pts):
            n = max(1, round(L / .5))
            for i in range(n):
                p, q = a.lerp(b, i / n), a.lerp(b, (i + 1) / n)
                for zz in (h * .42, h * .82): limb(p + Vector((0, 0, zz + rnd(-.012, .012))), q + Vector((0, 0, zz + rnd(-.012, .012))), .017, .017, m, 5, False)
                if i: cyl(p.x, p.y, 0, .028, h * rnd(.98, 1.08), m, .024, 6, False)
        for p in pts: cyl(p[0], p[1], 0, .032, h * rnd(1.04, 1.12), m, .026, 6, False)

def gate(x, y, rot=0, w=.4, kind='picket', col=None, open_=25, h=None):
    "A gate whose hinge post is at (x, y) and which closes along `rot`; drawn swung open by `open_` degrees."
    m = ('board:' + C(col or 'wall.boardWhite')) if kind == 'picket' else ('wood:' + C(col or 'trim.woodLight')); h = h or .25
    with at(x, y, 0, rot):
        box(0, 0, 0, .06, .06, h + .05, m, .008); box(w, 0, 0, .06, .06, h + .05, m, .008)
        with at(.03, 0, 0, -open_):
            for zz in (h * .28, h * .72): box(w / 2 - .03, 0, zz, w - .08, .02, .03, m, .004)
            prism([(.02, -.01, h * .28), (.05, -.01, h * .28), (w - .08, -.01, h * .72), (w - .11, -.01, h * .72)], (0, .02, 0), m)
            n = max(2, round((w - .08) / .085))
            for i in range(n): box(.02 + (w - .1) * (i + .5) / n, .014, .03, .05, .016, h * (.82 + .14 * math.sin(math.pi * (i + .5) / n)), m, .004)

def foliage(masses, tones=('leaf.dark', 'leaf.mid', 'leaf.light'), clump=.085, density=1.0, flat=.62):
    """Leafy masses: each (x, y, z, r) becomes a lumpy core covered in small leaf clumps, lighter where the sun reaches.
    Returns the outer surface points as (position, outward direction) for placing fruit and flowers ON the surface."""
    surf = []; cs = [(Vector(m[:3]), m[3]) for m in masses]; lite = (KEY * .65 + WASH * .35)
    for c, r in cs: ball(c.x, c.y, c.z, r * .93, 'leaf:' + C(tones[0], 'leaf'), sz=.9, sub=2, jit=.05)
    for c, r in cs:
        n = max(8, int(density * 46 * (r / .3) ** 2)); ph = rnd(0, 6.28)
        for i in range(n):
            zz = 1 - 1.72 * (i + .5) / n; rr = math.sqrt(max(0, 1 - zz * zz)); a = ph + i * 2.39996; d = Vector((math.cos(a) * rr, math.sin(a) * rr, zz * .9)); p = c + d * r
            if any(o is not c and (p - o).length < orr * .86 for o, orr in cs): continue
            s = d.normalized().dot(lite) + rnd(-.3, .3); tone = tones[2] if s > .5 else tones[1] if s > -.05 else tones[0]
            cr = clump * rnd(.75, 1.25) * (r / .3) ** .35
            ball(p.x, p.y, p.z, cr, 'leaf:' + C(tone, 'leaf'), sx=rnd(.9, 1.15), sy=rnd(.9, 1.15), sz=flat, sub=2, jit=.1)
            surf.append((p + d * cr * .55, d.normalized()))
    return surf

def _fruit(surf, n, r=.05, mat='fruit:#e2362f', gap=.15, leaf=True):
    "Put n fruits on the camera side of a foliage surface, sitting proud of the leaves."
    view = Vector((.61, .61, .5)); c = sorted(surf, key=lambda s: -s[1].dot(view) + rnd(-.45, .45)); done = []
    for p, d in c:
        if len(done) >= n: break
        if d.dot(view) < .05 or any((p - q).length < gap for q in done): continue
        q = p + d * r * .5; ball(q.x, q.y, q.z, r * rnd(.9, 1.1), mat, sz=.92, sub=2); done.append(p)
        if leaf: ball(q.x + r * .5, q.y - r * .3, q.z + r * .95, r * .5, 'leaf:leaf.light', sz=.4, sub=1)
    return done

def hedge(pts, h=.26, w=.18, tones=('leaf.deep', 'leaf.hedge', 'leaf.mid'), flowers=None):
    "A clipped hedge along the polyline; flowers: a colour to dot it with blossom."
    for a, b, L, rot in _segments(pts):
        n = max(1, round(L / (w * .8))); ms = []
        for i in range(n + 1):
            p = a.lerp(b, i / n); ms.append((p.x + rnd(-.01, .01), p.y + rnd(-.01, .01), h * rnd(.5, .58), w * rnd(.56, .64)))
        s = foliage(ms, tones, clump=.06, density=1.1)
        if flowers: _fruit(s, int(L * 9), .022, 'flower:' + C(flowers, 'accent'), .08, False)

def stone_wall(pts, h=.2, w=.11, col='wall.stone'):
    "A low dry-stone wall: courses of separate lumpy stones with flat cap stones."
    m = 'stone:' + C(col, 'wall')
    for a, b, L, rot in _segments(pts):
        rows = max(1, round((h - .03) / .065)); rh = (h - .03) / rows
        with at(a.x, a.y, 0, rot):
            for r in range(rows):
                x = -.02 - (r % 2) * .05
                while x < L:
                    sl = rnd(.09, .16); x1 = min(L + .02, x + sl)
                    if x1 - max(x, -.02) > .03: box((max(x, -.02) + x1) / 2, rnd(-.008, .008), r * rh, x1 - max(x, -.02) - .008, w * rnd(.9, 1.05), rh - .006, m, .016)
                    x += sl
            x = -.03
            while x < L:
                sl = rnd(.14, .22); x1 = min(L + .03, x + sl); box((x + x1) / 2, 0, h - .03, x1 - x - .008, w + .03, .03, 'stone:' + shade(C(col, 'wall'), .12), .01); x += sl

# ------------------------------------------------------------------------------------------------------------------
# PLANTS
# ------------------------------------------------------------------------------------------------------------------
def tree(x, y, h=1.4, r=.5, fruit='#e2362f', nfruit=11, tones=('leaf.dark', 'leaf.mid', 'leaf.light'), lean=0.0, trunk='wood:leaf.trunk', blossom=None, masses=5):
    """A broadleaf tree about `h` tall with a canopy about `r` wide: a trunk with flared roots and two boughs, a canopy of
    layered leafy masses, and fruit (a colour, or None) sitting on the outside. blossom: a colour for small flowers. Vary it with seed()."""
    with at(x, y, 0):
        th = h * .36; top = Vector((lean, lean * .5, th))
        for i in range(5):
            a = i * 1.2566 + rnd(-.3, .3); limb((math.cos(a) * r * .27, math.sin(a) * r * .27, .0), (math.cos(a) * .03, math.sin(a) * .03, th * .4), r * .05, r * .11, trunk, 6)
        limb((0, 0, 0), top * .5, r * .2, r * .15, trunk, 9); limb(top * .5, top * 1.25, r * .15, r * .12, trunk, 9)
        cz = h - r * .74; ms = [(top.x * 1.2, top.y * 1.2, cz + r * .2, r * .64)]; a0 = rnd(0, 6.28)
        for i in range(masses):
            a = a0 + i * 6.283 / masses + rnd(-.25, .25); d = r * rnd(.46, .56); rr = r * rnd(.44, .54)
            ms.append((top.x + math.cos(a) * d, top.y + math.sin(a) * d, cz - r * rnd(.12, .3), rr))
            if i % 2 == 0: limb(top * .85, (top.x + math.cos(a) * d * .7, top.y + math.sin(a) * d * .7, cz - r * .35), r * .07, r * .04, trunk, 6)
        s = foliage(ms, tones, clump=.09 * (r / .5) ** .5)
        if fruit: _fruit(s, nfruit, .05 * (r / .5) ** .3, 'fruit:' + C(fruit))
        if blossom: _fruit(s, nfruit * 3, .024, 'flower:' + C(blossom, 'leaf'), .07, False)

def pine(x, y, h=1.5, r=.4, tiers=4, tones=('leaf.pineDark', 'leaf.pine'), trunk='wood:leaf.trunkDark', snow=None):
    "A pine: a short trunk and `tiers` drooping, pointed skirts that shrink towards the tip. Vary it with seed()."
    with at(x, y, 0):
        tb = h * .14; cyl(0, 0, 0, r * .17, tb + .1, trunk, r * .12, 8)
        for i in range(4): a = i * 1.57 + rnd(0, .8); limb((math.cos(a) * r * .22, math.sin(a) * r * .22, 0), (0, 0, tb * .7), r * .04, r * .09, trunk, 5)
        span = h - tb; n = 9
        for i in range(tiers):
            t = i / tiers; z0 = tb + span * t * .92; rr = r * (1 - t * .78); hh = span * (1 / tiers) * 1.75 if i < tiers - 1 else h - z0; ph = rnd(0, 6.28)
            vs = [(rnd(-.01, .01), rnd(-.01, .01), z0 + hh), (0, 0, z0 + hh * .2)]
            for j in range(2 * n):
                a = ph + j * math.pi / n; q = rr * (rnd(.94, 1.06) if j % 2 == 0 else rnd(.66, .74)); vs.append((math.cos(a) * q, math.sin(a) * q, z0 - (rnd(.04, .09) * (r / .4) if j % 2 == 0 else -.02)))
            fs = []
            for j in range(2 * n): k = 2 + j; k2 = 2 + (j + 1) % (2 * n); fs += [(0, k, k2), (1, k2, k)]
            _mesh(vs, fs, 'leaf:' + C(tones[i % 2] if i % 2 == 0 else tones[1], 'leaf'))
            if snow: _mesh([(v[0] * .5, v[1] * .5, v[2] + (z0 + hh - v[2]) * .52 + .012) if k > 1 else (v[0], v[1], v[2] + .012) for k, v in enumerate(vs)], [f for f in fs if f[0] == 0], 'paint:' + C(snow))

def bush(x, y, r=.17, tones=('leaf.dark', 'leaf.mid', 'leaf.light'), flowers=None, berries=None, n=3):
    "A round shrub of two or three leafy masses; flowers / berries: a colour to dot it with."
    ms = [(x, y, r * .62, r * .8)]
    for i in range(n - 1): a = rnd(0, 6.28); ms.append((x + math.cos(a) * r * .62, y + math.sin(a) * r * .62, r * rnd(.4, .5), r * rnd(.52, .66)))
    s = foliage(ms, tones, clump=.058, density=1.15)
    if flowers: _fruit(s, int(18 * r / .17), .024, 'flower:' + C(flowers, 'accent'), .055, False)
    if berries: _fruit(s, int(12 * r / .17), .02, 'fruit:' + C(berries, 'accent'), .06, False)

def flower(x, y, h=.16, col='accent.poppy', centre='accent.sun'):
    "One flower: stem, two leaves, a head of petals with a centre."
    lx, ly = rnd(-.012, .012), rnd(-.012, .012); limb((x, y, 0), (x + lx, y + ly, h), .007, .005, 'leaf:leaf.dark', 4)
    for sg in (-1, 1): ball(x + sg * .02, y + sg * rnd(-.01, .01), h * rnd(.3, .5), .022, 'leaf:leaf.mid', sy=.5, sz=.45, sub=1)
    m = 'flower:' + C(col, 'accent'); hx, hy = x + lx, y + ly
    for i in range(5): a = i * 1.2566; ball(hx + math.cos(a) * .02, hy + math.sin(a) * .02, h + .004, .019, m, sz=.6, sub=1)
    ball(hx, hy, h + .012, .014, 'flower:' + C(centre, 'accent'), sub=1)

def flower_bed(x0, y0, x1, y1, cols=None, h=.15, edge='stone', gap=.085):
    "A soil bed (edged with small stones, or edge=None) planted with rows of flowers in the given colours."
    soil(x0, y0, x1, y1)
    if edge:
        for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
            L = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, round(L / .07))
            for i in range(n): t = (i + .5) / n; ball(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, .012, rnd(.026, .036), 'stone:wall.stone', sz=.7, sub=1, jit=.15, smooth=False)
    cols = cols or FLOWERS; nx, ny = max(1, round((x1 - x0 - .08) / gap)), max(1, round((y1 - y0 - .08) / gap))
    for i in range(nx):
        for j in range(ny):
            px, py = x0 + .04 + (x1 - x0 - .08) * (i + .5) / nx + rnd(-.015, .015), y0 + .04 + (y1 - y0 - .08) * (j + .5) / ny + rnd(-.015, .015)
            flower(px, py, h * rnd(.75, 1.15), cols[(i + j * 2) % len(cols)] if rnd() > .25 else pick(cols))

def tuft(x, y, s=1.0, tones=('ground.grassDark', 'leaf.mid', 'ground.grassLight')):
    "A tuft of grass blades."
    n = RNG.randint(5, 8)
    for i in range(n):
        a = rnd(0, 6.28); l = rnd(.05, .11) * s; w = .011 * s; d = Vector((math.cos(a), math.sin(a), 0)); side = Vector((-d.y, d.x, 0)) * w; b = Vector((x, y, 0)) + d * rnd(0, .012)
        m_ = b + d * l * .3 + Vector((0, 0, l * .6)); t = b + d * l * rnd(.55, .9) + Vector((0, 0, l))
        _raw([b - side, b + side, m_ + side * .7, m_ - side * .7, t], [(0, 1, 2, 3), (3, 2, 4)], 'leaf:' + C(pick(tones)))

def tufts(n, x0, y0, x1, y1, avoid=(), flowers=.18, s=1.0):
    "Scatter n grass tufts (and a share of small wild flowers) over a rectangle, keeping out of the `avoid` rectangles (x0, y0, x1, y1)."
    for i in range(n):
        x, y = rnd(x0, x1), rnd(y0, y1)
        if any(a[0] <= x <= a[2] and a[1] <= y <= a[3] for a in avoid): continue
        tuft(x, y, s * rnd(.8, 1.2))
        if rnd() < flowers:
            fx, fy = x + rnd(-.04, .04), y + rnd(-.04, .04); c = pick(['accent.white', 'accent.sun', 'accent.pink', 'accent.white']); hh = rnd(.04, .07)
            limb((fx, fy, 0), (fx, fy, hh), .004, .004, 'leaf:leaf.mid', 3); ball(fx, fy, hh, .017, 'flower:' + C(c), sz=.6, sub=1)

# ------------------------------------------------------------------------------------------------------------------
# GROUND AND PROPS
# ------------------------------------------------------------------------------------------------------------------
def soil(x0, y0, x1, y1, col='ground.soil', h=.035):
    "A raised bed of earth with a few clods."
    box((x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0, y1 - y0, h, 'soil:' + C(col), .02)
    for i in range(int((x1 - x0) * (y1 - y0) * 90)): ball(rnd(x0 + .03, x1 - .03), rnd(y0 + .03, y1 - .03), h, rnd(.012, .022), 'soil:' + C(pick(['ground.soilDark', 'ground.soil'])), sz=.5, sub=1)

def paving(x0, y0, x1, y1, col='ground.pavement', size=.2, h=.022):
    "Flagstones in broken courses."
    m = 'stone:' + C(col); ny = max(1, round((y1 - y0) / size)); sy = (y1 - y0) / ny
    for j in range(ny):
        x = x0
        while x < x1 - .02:
            sx = min(x1 - x, size * rnd(.8, 1.5))
            if x1 - (x + sx) < size * .45: sx = x1 - x
            box(x + sx / 2, y0 + (j + .5) * sy, 0, sx - .014, sy - .014, h * rnd(.8, 1.2), m, .008); x += sx

def stepping_stones(pts, r=.085, col='ground.pavement'):
    "Irregular flat stones at the given (x, y) points."
    for x, y in pts:
        a = rnd(0, 6.28); cyl(x, y, 0, r * rnd(.9, 1.15), .024, 'stone:' + C(col), r * .85, RNG.randint(6, 8), False)

def rock(x, y, r=.09, col='wall.stone'):
    ball(x, y, r * .35, r, 'stone:' + C(col, 'wall'), sx=rnd(.85, 1.2), sy=rnd(.85, 1.2), sz=rnd(.55, .75), sub=1, jit=.16, smooth=False)

def barrel(x, y, r=.1, h=.24, col='wall.wood', lying=False):
    "A wooden barrel with iron hoops."
    m = 'wood:' + C(col); n = 12
    cyl(x, y, 0, r * .86, h * .34, m, r, n); cyl(x, y, h * .34, r, h * .32, m, r, n); cyl(x, y, h * .66, r, h * .34, m, r * .86, n)
    for zz, rr in ((h * .14, r * .945), (h * .5, r * 1.02), (h * .84, r * .945)): cyl(x, y, zz, rr + .004, .022, 'metal:trim.iron', n=n)
    cyl(x, y, h - .012, r * .78, .006, 'wood:' + shade(C(col), -.2), n=n)

def crate(x, y, s=.2, rot=0, col='wall.woodPale', z=0):
    "A slatted wooden crate."
    m = 'wood:' + C(col); d = 'wood:' + shade(C(col), -.22)
    with at(x, y, z, rot):
        box(0, 0, 0, s - .02, s - .02, s - .01, d, .004)
        for i in range(3): zz = s * (i + .5) / 3 - s * .13; box(0, 0, zz, s, s, s * .26, m, .006)
        for sx in (-1, 1):
            for sy in (-1, 1): box(sx * (s / 2 - .012), sy * (s / 2 - .012), 0, .03, .03, s, m, .005)

def sack(x, y, s=1.0, col='#d9c08a', lean=0):
    "A tied grain sack."
    m = 'cloth:' + C(col); ball(x, y, .09 * s, .095 * s, m, sx=1, sy=.85, sz=1.15, sub=2, jit=.05); cyl(x, y, .175 * s, .03 * s, .03 * s, 'cloth:' + shade(C(col), -.25), n=7)
    ball(x, y, .215 * s, .04 * s, m, sz=.6, sub=1, jit=.2)

def pot(x, y, r=.07, plant='bush', col='roof.terracotta', flowers='accent.pink'):
    "A terracotta pot with a small shrub (plant='bush'), flowers ('flowers') or nothing (None)."
    m = 'paint:' + C(col); cyl(x, y, 0, r * .72, r * 1.3, m, r, 10); cyl(x, y, r * 1.3, r * 1.1, r * .25, m, n=10); cyl(x, y, r * 1.5, r * .9, .008, 'soil:ground.soilDark', n=10)
    if plant == 'bush':
        s = foliage([(x, y, r * 1.55 + r * .9, r * 1.15)], clump=.045, density=1.3)
        if flowers: _fruit(s, 7, .022, 'flower:' + C(flowers, 'accent'), .05, False)
    elif plant == 'flowers':
        with at(0, 0, r * 1.5):
            for i in range(5): a = i * 1.2566 + rnd(0, .5); flower(x + math.cos(a) * r * .45, y + math.sin(a) * r * .45, rnd(.08, .13), flowers)

def bench(x, y, rot=0, w=.5, col='wall.wood'):
    "A park bench: slatted seat and back on iron ends. It faces local +y."
    m = 'wood:' + C(col); iron = 'metal:trim.iron'
    with at(x, y, 0, rot):
        for sx in (-1, 1):
            xx = sx * (w / 2 - .04); box(xx, .0, 0, .025, .03, .2, iron, .004); box(xx, .15, 0, .025, .03, .2, iron, .004); box(xx, .075, .19, .028, .2, .02, iron, .004)
            limb((xx, -.01, .2), (xx, -.05, .42), .013, .013, iron, 5)
        for i in range(3): box(0, .02 + i * .062, .21, w, .05, .02, m, .005)
        for i in range(2): prism([(-w / 2, -.02 - i * .012, .29 + i * .075), (w / 2, -.02 - i * .012, .29 + i * .075), (w / 2, -.033 - i * .012, .35 + i * .075), (-w / 2, -.033 - i * .012, .35 + i * .075)], (0, .02, 0), m)

def lamp(x, y, h=.87, lit=True, name='lamp'):
    "A street lamp: iron post and a four-sided lantern. Marks the lantern as `name`."
    iron = 'metal:trim.iron'; cyl(x, y, 0, .05, .05, iron, .035, 8); cyl(x, y, .05, .028, .05, iron, .02, 8); cyl(x, y, .1, .016, h - .28, iron, .013, 7)
    cyl(x, y, h - .18, .03, .02, iron, .045, 4, False); cyl(x, y, h - .16, .04, .1, 'glasslit:x' if lit else 'glass:x', .055, 4, False)
    cyl(x, y, h - .06, .075, .045, iron, .012, 4, False); ball(x, y, h, .014, iron, sub=1); mark(name, x, y, h - .11)

def cart(x, y, rot=0, load='hay', col='wall.wood'):
    "A two-wheeled hand cart with shafts, resting on its prop. load: 'hay', 'apples', 'sacks' or None. Its shafts point along local +x."
    m = 'wood:' + C(col); iron = 'metal:trim.iron'; L, W, zb = .46, .3, .17
    with at(x, y, 0, rot):
        box(0, 0, zb, L, W, .03, m, .006)
        for sy in (-1, 1):
            for zz in (.03, .1): box(0, sy * (W / 2 - .012), zb + zz, L, .022, .05, m, .005)
            for xx in (-L / 2 + .02, 0, L / 2 - .02): box(xx, sy * (W / 2 - .012), zb, .03, .03, .17, m, .004)
            limb((-.02, sy * (W / 2 + .012), .13), (-.02, sy * (W / 2 + .042), .13), .13, .13, 'wood:' + shade(C(col), -.25), 12); limb((-.02, sy * (W / 2 + .04), .13), (-.02, sy * (W / 2 + .05), .13), .1, .1, 'wood:' + shade(C(col), .12), 12)
            limb((-.02, sy * (W / 2 + .045), .13), (-.02, sy * (W / 2 + .062), .13), .03, .025, iron, 8)
            limb((L / 2 - .02, sy * (W / 2 - .03), zb + .02), (L / 2 + .3, sy * (W / 2 - .05), zb + .0), .016, .013, m, 5)
        for xx in (-L / 2 + .012, L / 2 - .012): box(xx, 0, zb + .03, .022, W - .03, .12, m, .005)
        limb((L / 2 - .06, 0, zb), (L / 2 + .02, 0, 0), .014, .014, m, 5); limb((-.02, -W / 2 - .04, .13), (-.02, W / 2 + .04, .13), .012, .012, iron, 5)
        if load == 'hay':
            for i in range(7): ball(rnd(-.13, .13), rnd(-.07, .07), zb + .14 + rnd(0, .05), rnd(.08, .11), 'straw:roof.straw', sz=.7, sub=1, jit=.2, smooth=False)
        elif load == 'apples':
            for i in range(26): ball(rnd(-.17, .17), rnd(-.1, .1), zb + .12 + rnd(0, .035), .036, 'fruit:' + pick(['#e2362f', '#e2362f', '#f0683a', '#c9d44a']), sub=1)
        elif load == 'sacks':
            with at(0, 0, zb + .03): sack(-.1, 0, .85); sack(.08, .03, .8)

def hay_bale(x, y, rot=0, z=0, round_=False):
    "A straw bale tied with twine; round_=True gives a rolled bale lying on its side."
    with at(x, y, z, rot):
        if round_:
            limb((-.13, 0, .15), (.13, 0, .15), .15, .15, 'straw:roof.straw', 14); limb((-.135, 0, .15), (.135, 0, .15), .1, .1, 'straw:' + shade(C('roof.straw'), -.14), 12)
            for xx in (-.07, .07): limb((xx - .008, 0, .15), (xx + .008, 0, .15), .153, .153, 'cloth:#c9a45a', 14)
        else:
            box(0, 0, 0, .34, .2, .17, 'straw:roof.straw', .02)
            for i in range(14): ball(rnd(-.15, .15), rnd(-.09, .09), .17, rnd(.018, .03), 'straw:' + C(pick(['roof.straw', 'roof.honey', '#f0d27a'])), sz=.4, sub=1)
            for xx in (-.08, .08): box(xx, 0, -.002, .014, .208, .178, 'cloth:#b98d4a', .003)

def churn(x, y, s=1.0):
    "A metal milk churn with a lid and two handles."
    m = 'metal:#c9d2dc'
    with at(x, y, 0, s=s):
        cyl(0, 0, 0, .075, .2, m, n=12); cyl(0, 0, .2, .075, .05, m, .048, 12); cyl(0, 0, .25, .048, .04, m, n=10); cyl(0, 0, .29, .06, .022, m, n=10); cyl(0, 0, .31, .03, .015, m, n=8)
        for zz in (.02, .17): cyl(0, 0, zz, .078, .014, 'metal:#9aa6b4', n=12)
        for sx in (-1, 1): limb((sx * .075, 0, .15), (sx * .1, 0, .19), .008, .008, m, 4); limb((sx * .1, 0, .19), (sx * .06, 0, .235), .008, .008, m, 4)

def basket(x, y, r=.085, fill='#e2362f'):
    "A woven basket, filled with fruit of the given colour (or None)."
    cyl(x, y, 0, r * .8, r * 1.05, 'straw:#c99a55', r, 10)
    for zz in (.25, .6, .95): cyl(x, y, r * zz, r * (.82 + .2 * zz) + .004, .012, 'straw:#a8743f', n=10)
    if fill:
        for i in range(9): a = i * 2.4; q = r * .5 * math.sqrt(i / 9); ball(x + math.cos(a) * q * 1.2, y + math.sin(a) * q * 1.2, r * 1.08 + (.02 if i < 3 else 0), r * .36, 'fruit:' + C(fill), sub=1)

def well(x, y, r=.2, col='wall.stone', roof='terracotta', name='well'):
    "A round stone well with a little tiled roof, a windlass and a bucket."
    m = 'stone:' + C(col, 'wall')
    with at(x, y, 0):
        for c in range(3):
            n = 9
            for i in range(n):
                a = (i + (c % 2) * .5) * 6.283 / n
                with at(math.cos(a) * r, math.sin(a) * r, c * .075, math.degrees(a) + 90): box(0, 0, 0, r * .68, .075, .07, m, .016)
        cyl(0, 0, .0, r - .02, .16, 'paint:#2b6f9a', n=14); cyl(0, 0, .225, r + .045, .02, 'stone:' + shade(C(col, 'wall'), .12), r + .03, 14, False); cyl(0, 0, .2, r - .04, .05, 'paint:#24577c', n=14)
        for sx in (-1, 1): box(sx * (r + .0), 0, .2, .045, .045, .5, 'wood:trim.wood', .006)
        limb((-r, 0, .52), (r, 0, .52), .022, .022, 'wood:trim.woodLight', 7); limb((r, 0, .52), (r + .07, 0, .52), .008, .008, 'metal:trim.iron', 4); limb((r + .07, 0, .52), (r + .07, 0, .45), .008, .008, 'metal:trim.iron', 4)
        limb((.03, 0, .52), (.03, 0, .36), .005, .005, 'cloth:#c9a45a', 4); cyl(.03, 0, .28, .04, .08, 'wood:wall.wood', .05, 8); cyl(.03, 0, .3, .045, .012, 'metal:trim.iron', n=8)
        roof_gable(Body(-r - .04, -.11, r + .04, .11, 0, .7), rise=.13, axis='x', over=.05, over_end=.04, col=roof, wall='wood:trim.wood', ridge=.022)
        mark(name, 0, 0, .25)
