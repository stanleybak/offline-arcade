"""Build Sproutabout's models: ../models/sproutabout.glb (every model, one node each) and ../models/models.json.

  flock /tmp/sproutabout-blender.lock env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P sproutabout/blender/build.py
"""
import sys, os, json, glob, importlib
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit
for f in sorted(glob.glob(os.path.join(HERE, 'models_*.py'))): importlib.import_module(os.path.basename(f)[:-3])

OUT = os.path.normpath(os.path.join(HERE, '..', 'models'))


def main():
    os.makedirs(OUT, exist_ok=True)
    meshes = []; entries = {}; seen = set()
    for m in kit.MODELS:
        assert m['name'] not in seen, 'two models are called ' + m['name']; seen.add(m['name'])
        kit.reset(); m['fn']()
        r = kit.finish(m['name'], m['keep'], m['meta'].pop('ground', not m['keep']))
        meshes.append(r)
        e = {'group': m['group'], 'size': [round(v, 2) for v in r['size']], 'min': [round(v, 2) for v in r['min']], 'tris': r['tris']}
        e.update(m['meta']); entries[m['name']] = e
        print('%-18s %-8s size %5.2f %5.2f %5.2f  %5d tris %5d verts' % (m['name'], m['group'], *r['size'], r['tris'], r['verts']))
    size = kit.pack(os.path.join(OUT, 'sproutabout.glb'), meshes)
    keys = {k: [round(v * 255) for v in kit.lin(k)] for k in ('pot', 'potDark', 'potLight', 'bloom', 'bloomDark', 'bloomLight')}
    tmp = os.path.join(OUT, 'models.json.tmp')
    with open(tmp, 'w') as f:
        f.write('{\n  "version": 1,\n  "file": "sproutabout.glb",\n  "keys": %s,\n  "models": {\n' % json.dumps(keys))
        f.write(',\n'.join('    %s: %s' % (json.dumps(k), json.dumps(v)) for k, v in entries.items()))
        f.write('\n  }\n}\n')
    os.replace(tmp, os.path.join(OUT, 'models.json'))
    print('%d models, %d triangles, %d vertices, sproutabout.glb %.0f kB' % (len(meshes), sum(m['tris'] for m in meshes), sum(m['verts'] for m in meshes), size / 1e3))


main()
