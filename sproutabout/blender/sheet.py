"""Render a contact sheet of models from the built ../models/sproutabout.glb (so the sheet shows what the game loads).

  blender -b -P sproutabout/blender/sheet.py -- OUT.png [--cols N] [--group NAME] [--az DEG] [--elev DEG] [name name ...]
Labels (name, triangles) are drawn with Blender text objects under each model.
"""
import bpy, sys, os, json, math
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.normpath(os.path.join(HERE, '..', 'models'))
args = sys.argv[sys.argv.index('--') + 1:]
out = args.pop(0); cols = None; names = []; group = None; AZ_DEG = 24.0; ELEV_DEG = 32.0
while args:
    a = args.pop(0)
    if a == '--cols': cols = int(args.pop(0))
    elif a == '--group': group = args.pop(0)
    elif a == '--az': AZ_DEG = float(args.pop(0))
    elif a == '--elev': ELEV_DEG = float(args.pop(0))
    else: names.append(a)
info = json.load(open(os.path.join(MODELS, 'models.json')))['models']
if group: names += [n for n, e in info.items() if e['group'] == group or e.get('world') == group]
if not names: names = list(info)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
ELEV = math.radians(ELEV_DEG); AZ = math.radians(AZ_DEG)   # --az 180 looks from behind
mat = bpy.data.materials.new('vc'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
vc = nt.nodes.new('ShaderNodeVertexColor')
nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color']); bsdf.inputs['Roughness'].default_value = .8
bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, 'sproutabout.glb'))
byname = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
for o in byname.values():
    vc.layer_name = o.data.color_attributes[0].name
    o.data.materials.clear(); o.data.materials.append(mat)
    if o.name not in names: o.hide_render = True

wmax = max(max(info[n]['size'][0], info[n]['size'][2]) for n in names); hmax = max(info[n]['size'][1] for n in names)
cell = wmax * 1.25; cols = cols or min(len(names), 6); rowp = cell + hmax * .8 / math.tan(ELEV)
pts = []
tm = bpy.data.materials.new('t'); tm.use_nodes = True
tm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1)
for i, n in enumerate(names):
    o = byname[n]; c, r = i % cols, i // cols
    x = (c - (cols - 1) / 2) * cell; y = -r * rowp
    o.location = (x, y, 0)
    d = info[n]['size']; mn = info[n]['min']
    for sx in (-1, 1):
        for sy in (-1, 1):
            for z in (mn[1], mn[1] + d[1]): pts.append(Vector((x + sx * max(d[0], abs(mn[0]) * 2) / 2, y + sy * d[2] / 2, z)))
    cu = bpy.data.curves.new('l', 'FONT'); cu.body = '%s  %d' % (n, info[n]['tris']); cu.size = cell * .085; cu.align_x = 'CENTER'
    t = bpy.data.objects.new('l', cu); scene.collection.objects.link(t); t.location = (x, y - d[2] / 2 - cell * .16, .01); t.data.materials.append(tm)
    pts.append(Vector((x, y - d[2] / 2 - cell * .3, 0)))

bpy.ops.mesh.primitive_plane_add(size=4000, location=(0, 0, min(0, min(info[n]['min'][1] for n in names))))
g = bpy.context.object; gm = bpy.data.materials.new('ground'); gm.use_nodes = True
gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.16, .15, .24, 1)
gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
g.data.materials.append(gm)
d = Vector((math.sin(AZ) * math.cos(ELEV), math.cos(AZ) * math.cos(ELEV), -math.sin(ELEV)))
right = Vector((math.cos(AZ), -math.sin(AZ), 0)); up = right.cross(d)
us = [p.dot(right) for p in pts]; vs = [p.dot(up) for p in pts]
w = (max(us) - min(us)) * 1.04; h = (max(vs) - min(vs)) * 1.06
centre = right * (min(us) + max(us)) / 2 + up * (min(vs) + max(vs)) / 2
cam_d = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cam_d); scene.collection.objects.link(cam)
cam_d.type = 'ORTHO'; cam_d.ortho_scale = max(w, h); cam_d.clip_end = 5000
cam.matrix_world = Matrix((right.to_4d(), up.to_4d(), (-d).to_4d(), (0, 0, 0, 1))).transposed()
cam.matrix_world.translation = centre - d * 1500
scene.camera = cam
px = min(1800 / w, 1500 / h)
scene.render.resolution_x = int(w * px); scene.render.resolution_y = int(h * px); scene.render.resolution_percentage = 100
sun_d = bpy.data.lights.new('s', 'SUN'); sun_d.energy = 3.0; sun_d.angle = math.radians(6)
sun = bpy.data.objects.new('s', sun_d); scene.collection.objects.link(sun)
sun.rotation_euler = (math.radians(50), 0, math.radians(-35))
world = bpy.data.worlds.new('w'); world.use_nodes = True; scene.world = world
world.node_tree.nodes['Background'].inputs['Color'].default_value = (.85, .88, 1, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = .9
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 20
scene.cycles.use_denoising = False; scene.cycles.max_bounces = 2
scene.render.threads_mode = 'FIXED'; scene.render.threads = 8
scene.view_settings.view_transform = 'Standard'
scene.render.filepath = out; scene.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
