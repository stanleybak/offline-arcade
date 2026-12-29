"""Render a contact sheet of built GLBs (imported back from ../models, so the sheet shows what the game will load).

  blender -b -P nibbleton/blender/sheet.py -- OUT.png [--cell M] [--cols N] [--px PIXELS_PER_METRE] name name ...
Writes OUT.png (unlabelled render) and OUT.png.json (label positions); sheet_labels.py draws the labels.
The models stand in a grid at one common scale, seen from a tilted orthographic camera on a mid-green ground.
"""
import bpy, sys, os, json, math
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.normpath(os.path.join(HERE, '..', 'models'))

args = sys.argv[sys.argv.index('--') + 1:]
out = args.pop(0)
opt = {'--cell': None, '--cols': None, '--px': None, '--row': None}
names = []
while args:
    a = args.pop(0)
    if a in opt: opt[a] = float(args.pop(0))
    else: names.append(a)
info = json.load(open(os.path.join(MODELS, 'models.json')))['models']

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
ELEV = math.radians(40); AZ = math.radians(22)

mat = bpy.data.materials.new('vc'); mat.use_nodes = True
nt = mat.node_tree; bsdf = nt.nodes['Principled BSDF']
vc = nt.nodes.new('ShaderNodeVertexColor')
nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color']); bsdf.inputs['Roughness'].default_value = .85

objs = []
for n in names:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, info[n]['file']))
    new = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    assert len(new) == 1, (n, new)
    o = new[0]
    vc.layer_name = o.data.color_attributes[0].name
    o.data.materials.clear(); o.data.materials.append(mat)
    objs.append((n, o))

hmax = max(info[n]['size'][1] for n in names)
wmax = max(max(info[n]['size'][0], info[n]['size'][2]) for n in names)
cell = opt['--cell'] or wmax * 1.25
cols = int(opt['--cols'] or min(len(names), 7))
rowp = opt['--row'] or (cell + hmax * .75 / math.tan(ELEV))
rows = math.ceil(len(names) / cols)
labels = []
pts = []
for i, (n, o) in enumerate(objs):
    c, r = i % cols, i // cols
    x = (c - (cols - 1) / 2) * cell; y = -r * rowp
    o.location = (x, y, 0)
    d = info[n]['size']
    labels.append((n, Vector((x, y - d[2] / 2 - cell * .08, 0))))
    for sx in (-1, 1):
        for sy in (-1, 1):
            for z in (0, d[1]): pts.append(Vector((x + sx * d[0] / 2, y + sy * d[2] / 2, z)))
    pts.append(Vector((x, y - cell * .75, 0)))

bpy.ops.mesh.primitive_plane_add(size=4000, location=(0, 0, 0))
g = bpy.context.object; gm = bpy.data.materials.new('ground'); gm.use_nodes = True
gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.11, .27, .09, 1)
gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
g.data.materials.append(gm)

# camera: orthographic, looking down at ELEV, turned AZ to show the front and one side
d = Vector((math.sin(AZ) * math.cos(ELEV), math.cos(AZ) * math.cos(ELEV), -math.sin(ELEV)))      # view direction
right = Vector((math.cos(AZ), -math.sin(AZ), 0)); up = right.cross(d)
us = [p.dot(right) for p in pts]; vs = [p.dot(up) for p in pts]
w = max(us) - min(us); h = max(vs) - min(vs)
w *= 1.04; h *= 1.06
centre = right * (min(us) + max(us)) / 2 + up * (min(vs) + max(vs)) / 2
cam_d = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cam_d); scene.collection.objects.link(cam)
cam_d.type = 'ORTHO'; cam_d.ortho_scale = max(w, h); cam_d.clip_end = 5000
cam.matrix_world = Matrix((right.to_4d(), up.to_4d(), (-d).to_4d(), (0, 0, 0, 1))).transposed()
cam.matrix_world.translation = centre - d * 1500
cam.matrix_world[3][3] = 1
scene.camera = cam
px = opt['--px'] or min(2400 / w, 2400 / h)
scene.render.resolution_x = int(w * px); scene.render.resolution_y = int(h * px); scene.render.resolution_percentage = 100

sun_d = bpy.data.lights.new('s', 'SUN'); sun_d.energy = 3.2; sun_d.angle = math.radians(4)
sun = bpy.data.objects.new('s', sun_d); scene.collection.objects.link(sun)
sun.rotation_euler = (math.radians(50), 0, math.radians(-35))
world = bpy.data.worlds.new('w'); world.use_nodes = True; scene.world = world
world.node_tree.nodes['Background'].inputs['Color'].default_value = (.75, .85, 1, 1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value = .9

scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 24
scene.cycles.use_denoising = False; scene.cycles.max_bounces = 2
scene.render.threads_mode = 'FIXED'; scene.render.threads = 8
scene.view_settings.view_transform = 'Standard'
scene.render.filepath = out; scene.render.image_settings.file_format = 'PNG'
bpy.context.view_layer.update()
bpy.ops.render.render(write_still=True)

from bpy_extras.object_utils import world_to_camera_view
lab = []
for n, p in labels:
    c = world_to_camera_view(scene, cam, p)
    lab.append({'name': n, 'x': c.x * scene.render.resolution_x, 'y': (1 - c.y) * scene.render.resolution_y})
json.dump({'labels': lab, 'px': px}, open(out + '.json', 'w'))
