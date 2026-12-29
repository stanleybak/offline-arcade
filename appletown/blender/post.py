# post.py meta.json : finishing step for one rendered sprite. Run by kit.render_sprite with ~/.venv/bin/python3 (needs Pillow).
# Tints the ground shadow, grades the colours a little warmer and richer, crops to the content, writes
# img/<type>_<variant>.webp and records the sprite in img/sprites.json (anchor and named points in image pixels).
import sys, os, json, fcntl
from PIL import Image, ImageEnhance, ImageChops
m = json.load(open(sys.argv[1])); im = Image.open(m['png']).convert('RGBA')
SHADOW = (0x1d, 0x23, 0x40); SHADOW_GAIN = 0.92; SAT = 1.14; CONTRAST = 1.05; WARM = (1.02, 1.0, 0.965); QUALITY = 88; ALPHA_CUT = 4; FLOOR = 13   # FLOOR: faint wide haze of sky shadow removed, so no box shows around a sprite

r, g, b, a = im.split()
# shadow-catcher pixels are pure black with partial alpha: give them the game's shadow colour instead of black
mx = ImageChops.lighter(ImageChops.lighter(r, g), b); isobj = mx.point(lambda v: 255 if v > 5 else int(v * 51))
rgb = Image.merge('RGB', (r, g, b))
if not m.get('raw'):
    rgb = ImageEnhance.Color(rgb).enhance(SAT); rgb = ImageEnhance.Contrast(rgb).enhance(CONTRAST)
    rgb = Image.merge('RGB', [ch.point(lambda v, k=k: min(255, int(v * k + .5))) for ch, k in zip(rgb.split(), WARM)])
rgb = Image.composite(rgb, Image.new('RGB', im.size, SHADOW), isobj)
a = Image.composite(a, a.point(lambda v: int(max(0, v - FLOOR) * 255 / (255 - FLOOR) * SHADOW_GAIN)), isobj)
im = Image.merge('RGBA', (*rgb.split(), a))
box = a.point(lambda v: 255 if v > ALPHA_CUT else 0).getbbox() or (0, 0, im.width, im.height)
im = im.crop(box); ax, ay = m['anchor'][0] - box[0], m['anchor'][1] - box[1]
os.makedirs(m['img'], exist_ok=True); fn = '%s_%d.webp' % (m['type'], m['variant']); path = os.path.join(m['img'], fn)
im.save(path, 'WEBP', quality=QUALITY, method=6, alpha_quality=95, exact=False)
if os.environ.get('APPLETOWN_KEEP_PNG'): im.save(os.path.join(os.environ['APPLETOWN_KEEP_PNG'], fn[:-5] + '.png'))

jp = os.path.join(m['img'], 'sprites.json')
with open(jp, 'a+') as f:
    fcntl.flock(f, fcntl.LOCK_EX); f.seek(0); txt = f.read()
    d = json.loads(txt) if txt.strip() else {}
    d['scale'] = m['scale']; d['zpx'] = round(m['zpx'], 3); sp = d.setdefault('sprites', {})
    e = sp.setdefault(m['type'], {}); e['w'], e['h'] = m['w'], m['h']
    if m.get('dev'): e['dev'] = True
    vs = e.setdefault('variants', [])
    while len(vs) <= m['variant']: vs.append(None)
    vs[m['variant']] = dict(file=fn, pw=im.width, ph=im.height, ax=ax, ay=ay, points={k: [round(p[0] - box[0], 1), round(p[1] - box[1], 1)] for k, p in m['points'].items()},
                            bytes=os.path.getsize(path), seconds=m['seconds'])
    f.seek(0); f.truncate(); f.write(json.dumps(d, indent=1, sort_keys=True))
print('%s %dx%d anchor %d,%d %.0f kB' % (fn, im.width, im.height, ax, ay, os.path.getsize(path) / 1024))
