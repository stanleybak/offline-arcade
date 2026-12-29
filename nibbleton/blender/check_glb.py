"""Check every GLB named in ../models/models.json without Blender (run with any python3).

For each file: valid GLB header and chunks, one scene, one node, one mesh with one triangle primitive, POSITION + NORMAL +
COLOR_0, no textures or images, index range, unit normals, bounds equal to the accessor's min/max, origin on the ground at
the footprint centre, and the `fit`, `size` and `tier` in models.json equal to the values measured from the vertices.
Prints one line per model and the totals; exits 1 if anything is wrong.
"""
import json, struct, os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.normpath(os.path.join(HERE, '..', 'models'))
LIMIT = {0: 1500, 1: 1500, 2: 1500, 3: 4000, 4: 4000}
CT = {5121: ('B', 1), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}
NC = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}


def read(doc, binb, ai):
    a = doc['accessors'][ai]; v = doc['bufferViews'][a['bufferView']]
    f, sz = CT[a['componentType']]; n = NC[a['type']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    assert off + a['count'] * n * sz <= v.get('byteOffset', 0) + v['byteLength'] + 3, 'accessor overruns its view'
    flat = struct.unpack_from('<%d%s' % (a['count'] * n, f), binb, off)
    return [flat[i:i + n] for i in range(0, len(flat), n)] if n > 1 else list(flat)


def check(name, e):
    path = os.path.join(MODELS, e['file']); b = open(path, 'rb').read()
    magic, ver, total = struct.unpack_from('<4sII', b, 0)
    assert magic == b'glTF' and ver == 2 and total == len(b), 'bad header'
    jl, jt = struct.unpack_from('<I4s', b, 12); assert jt == b'JSON'
    doc = json.loads(b[20:20 + jl])
    bl, bt = struct.unpack_from('<I4s', b, 20 + jl); assert bt == b'BIN\0' and 28 + jl + bl == len(b), 'bad BIN chunk'
    binb = b[28 + jl:]
    assert len(doc['scenes']) == 1 and len(doc['nodes']) == 1 and len(doc['meshes']) == 1, 'not one scene/node/mesh'
    assert 'images' not in doc and 'textures' not in doc and not doc.get('extensionsUsed'), 'textures or extensions'
    prims = doc['meshes'][0]['primitives']; assert len(prims) == 1 and prims[0].get('mode', 4) == 4
    at = prims[0]['attributes']; assert set(at) == {'POSITION', 'NORMAL', 'COLOR_0'}
    idx = read(doc, binb, prims[0]['indices']); pos = read(doc, binb, at['POSITION']); nor = read(doc, binb, at['NORMAL'])
    col = read(doc, binb, at['COLOR_0'])
    assert len(pos) == len(nor) == len(col) and len(idx) % 3 == 0 and max(idx) < len(pos) and len(set(idx)) == len(pos)
    assert all(abs(math.sqrt(sum(c * c for c in n)) - 1) < 1e-3 for n in nor), 'normals not unit length'
    mn = [min(p[k] for p in pos) for k in range(3)]; mx = [max(p[k] for p in pos) for k in range(3)]
    pa = doc['accessors'][at['POSITION']]
    assert all(abs(mn[k] - pa['min'][k]) < 1e-5 and abs(mx[k] - pa['max'][k]) < 1e-5 for k in range(3)), 'min/max wrong'
    assert abs(mn[1]) < 1e-4 and abs(mn[0] + mx[0]) < 1e-3 and abs(mn[2] + mx[2]) < 1e-3, 'origin not at the footprint centre on the ground'
    fit = max(math.hypot(p[0], p[2]) for p in pos)
    tier = 0 if fit < .5 else 1 if fit < 1 else 2 if fit < 2 else 3 if fit < 4 else 4
    assert abs(fit - e['fit']) <= .011 and tier == e['tier'], 'fit or tier differs from models.json (%.3f, T%d)' % (fit, tier)
    assert (0 if e['fit'] < .5 else 1 if e['fit'] < 1 else 2 if e['fit'] < 2 else 3 if e['fit'] < 4 else 4) == tier, 'listed fit gives another tier'
    assert all(abs((mx[k] - mn[k]) - e['size'][k]) <= .011 for k in range(3)), 'size differs from models.json'
    tris = len(idx) // 3; assert tris <= LIMIT[tier], '%d triangles over the limit' % tris
    return tier, fit, tris, len(pos), len(b), mx


def main():
    info = json.load(open(os.path.join(MODELS, 'models.json')))
    assert info['version'] == 1
    bad = 0; tt = tb = 0; per = {}
    for name, e in info['models'].items():
        try:
            tier, fit, tris, nv, size, mx = check(name, e)
            print('ok   %-16s T%d fit %5.2f  %5d tris %5d verts %7d bytes  %-18s %s%s' % (
                name, tier, fit, tris, nv, size, e['kind'], ','.join(e['districts']), '  clock %d' % e['clock'] if 'clock' in e else ''))
            tt += tris; tb += size; per[tier] = per.get(tier, 0) + 1
        except Exception as ex:
            bad += 1; print('FAIL %-16s %s' % (name, ex))
    extra = sorted(set(f for f in os.listdir(MODELS) if f.endswith('.glb')) - {e['file'] for e in info['models'].values()})
    if extra: bad += 1; print('FAIL GLBs not in models.json:', extra)
    dist = {}
    for e in info['models'].values():
        for d in e['districts']: dist.setdefault(d, set()).add(e['tier'])
    print('%d models, per tier %s, %d triangles, %.2f MB of GLB, %d failed' % (len(info['models']), dict(sorted(per.items())), tt, tb / 1e6, bad))
    print('tiers present per district:', {d: sorted(t) for d, t in sorted(dist.items())})
    sys.exit(1 if bad else 0)


main()
