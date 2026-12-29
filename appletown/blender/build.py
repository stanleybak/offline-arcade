#!/usr/bin/env python3
# build.py : renders Appletown's sprites with Blender. Run with ~/.venv/bin/python3 from anywhere.
#   build.py                 render every sprite whose script (or kit.py / post.py) changed since it was last rendered
#   build.py cottage         only that type (all its variants);   build.py cottage_1   only that variant
#   build.py --force ...     render even if nothing changed
#   build.py --list          show what exists and what is stale
#   build.py --jobs N        Blender processes at once (default 2; each is capped at 8 GB and uses 6 threads)
# A script declares its sprites in a header line:   # SPRITES: tree:2 pine:2      (type:variants ...)
# and is run as:  env PATH=/usr/bin:/bin memcap 8G blender -b -P <script>.py -- <type> <variant>
# State (hashes of script + kit.py + post.py per sprite) is kept in blender/.build_state.json.
import sys, os, re, json, hashlib, subprocess, time, glob
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); IMG = os.path.normpath(os.path.join(HERE, '..', 'img')); STATE = os.path.join(HERE, '.build_state.json')
MEMCAP = os.path.expanduser('~/.local/bin/memcap')
args = [a for a in sys.argv[1:] if not a.startswith('--')]; force = '--force' in sys.argv; jobs = 2
if '--jobs' in sys.argv: jobs = int(sys.argv[sys.argv.index('--jobs') + 1]); args = [a for a in args if a != str(jobs)]
jobs = max(1, min(jobs, 4))                                   # 4 x 8 GB stays under the machine's safe total
common = b''.join(open(os.path.join(HERE, f), 'rb').read() for f in ('kit.py', 'post.py'))
todo = []
for path in sorted(glob.glob(os.path.join(HERE, '*.py'))):
    src = open(path, 'rb').read(); m = re.search(rb'^# SPRITES:(.*)$', src, re.M)
    if not m: continue
    h = hashlib.sha1(src + common).hexdigest()
    for item in m.group(1).decode().split():
        t, n = item.split(':')
        for v in range(int(n)): todo.append((t, v, path, h))
state = json.load(open(STATE)) if os.path.exists(STATE) else {}
def stale(t, v, h): return state.get('%s_%d' % (t, v)) != h or not os.path.exists(os.path.join(IMG, '%s_%d.webp' % (t, v)))
if args: todo = [j for j in todo if j[0] in args or '%s_%d' % (j[0], j[1]) in args]
if '--list' in sys.argv:
    for t, v, path, h in todo: print('%-14s %-12s %s' % ('%s_%d' % (t, v), os.path.basename(path), 'stale' if stale(t, v, h) else 'up to date'))
    sys.exit()
run = [j for j in todo if force or stale(j[0], j[1], j[3])]
print('%d sprite(s) to render, %d up to date' % (len(run), len(todo) - len(run)), flush=True)
def one(job):
    t, v, path, h = job; t0 = time.time()
    cmd = ['env', 'PATH=/usr/bin:/bin'] + ([MEMCAP, '8G'] if os.path.exists(MEMCAP) else []) + ['blender', '-b', '-P', path, '--', t, str(v)]
    r = subprocess.run(cmd, capture_output=True, text=True); line = [l for l in r.stdout.splitlines() if l.startswith('SPRITE')]
    ok = r.returncode == 0 and bool(line)
    print(line[0] if ok else 'FAILED %s_%d (exit %d; killed by the memory cap if 137)\n%s' % (t, v, r.returncode, (r.stdout + r.stderr)[-1500:]), ' [%.0fs]' % (time.time() - t0), flush=True)
    return job, ok
bad = 0
with ThreadPoolExecutor(jobs) as ex:
    for (t, v, path, h), ok in ex.map(one, run):
        if ok: state['%s_%d' % (t, v)] = h; json.dump(state, open(STATE, 'w'), indent=1, sort_keys=True)
        else: bad += 1
sys.exit(1 if bad else 0)
