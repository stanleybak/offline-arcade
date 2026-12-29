"""Build Nibbleton's models: every GLB in ../models and ../models/models.json.

Run from the repo root (see README.md):
  blender -b -P nibbleton/blender/build.py                 all models
  blender -b -P nibbleton/blender/build.py -- bench duck   only these (models.json keeps the others)
"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kit
import models_small, models_mid, models_big          # noqa: F401  (they register their models with kit.model)

OUT = os.path.normpath(os.path.join(HERE, '..', 'models'))
LIMIT = {0: 1500, 1: 1500, 2: 1500, 3: 4000, 4: 4000}


def tier_of(fit):
    return 0 if fit < .5 else 1 if fit < 1 else 2 if fit < 2 else 3 if fit < 4 else 4


def main():
    names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    os.makedirs(OUT, exist_ok=True)
    jpath = os.path.join(OUT, 'models.json')
    known = {m['name'] for m in kit.MODELS}
    entries = {}
    if names and os.path.exists(jpath):
        try: entries = {k: v for k, v in json.load(open(jpath))['models'].items() if k in known}
        except Exception: entries = {}
    stats = {}
    warn = []
    for m in kit.MODELS:
        if names and m['name'] not in names: continue
        kit.reset()
        m['fn']()
        r = kit.finish(os.path.join(OUT, m['name'] + '.glb'), m['name'])
        t = tier_of(r['fit'])
        e = {'file': m['name'] + '.glb', 'tier': t, 'fit': round(r['fit'] + .005, 2), 'size': [round(v, 2) for v in r['size']],
             'kind': m['kind'], 'districts': m['districts']}
        if m['clock']: e['clock'] = m['clock']
        entries[m['name']] = e
        stats[m['name']] = r
        print('%-16s T%d fit %5.2f  size %5.2f %5.2f %5.2f  %5d tris %5d verts %6d bytes' % (m['name'], t, r['fit'], *r['size'], r['tris'], r['verts'], r['bytes']))
        if t != m['tier']: warn.append('%s: tier %d from its fit %.2f, designed as tier %d' % (m['name'], t, r['fit'], m['tier']))
        if r['tris'] > LIMIT[t]: warn.append('%s: %d triangles, limit %d' % (m['name'], r['tris'], LIMIT[t]))
    ordered = {m['name']: entries[m['name']] for m in kit.MODELS if m['name'] in entries}
    tmp = jpath + '.tmp'
    with open(tmp, 'w') as f:
        f.write('{\n  "version": 1,\n  "models": {\n')
        f.write(',\n'.join('    %s: %s' % (json.dumps(k), json.dumps(v)) for k, v in ordered.items()))
        f.write('\n  }\n}\n')
    os.replace(tmp, jpath)
    total = sum(os.path.getsize(os.path.join(OUT, v['file'])) for v in ordered.values())
    print('%d models in models.json, %d built now, GLBs total %.2f MB' % (len(ordered), len(stats), total / 1e6))
    for w in warn: print('WARNING', w)


main()
