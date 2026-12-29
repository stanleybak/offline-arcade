# farm_post.py png type variant quality pad : second finishing step for the farm sprites, run by farm_common after kit's post.py
# with ~/.venv/bin/python3 (Pillow). Takes the cropped, graded PNG that post.py keeps, adds `pad` transparent pixels on
# every side (so the antialiased roof apex and lamp posts never touch the picture's edge), saves the WebP again at
# `quality`, and moves the anchor and the named points in img/sprites.json by the padding.
import sys, os, json, fcntl
from PIL import Image
png, typ, var, q, pad = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
IMG = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img'))
im = Image.open(png).convert('RGBA'); out = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad), (0, 0, 0, 0)); out.paste(im, (pad, pad))
fn = '%s_%d.webp' % (typ, var); path = os.path.join(IMG, fn)
with open(os.path.join(IMG, 'sprites.json'), 'a+') as f:
    fcntl.flock(f, fcntl.LOCK_EX); f.seek(0); d = json.loads(f.read()); e = d['sprites'][typ]['variants'][var]
    if e['pw'] != im.width or e['ph'] != im.height: sys.exit('farm_post: %s does not match sprites.json' % png)
    out.save(path, 'WEBP', quality=q, method=6, alpha_quality=100, exact=False)
    e.update(pw=out.width, ph=out.height, ax=e['ax'] + pad, ay=e['ay'] + pad, points={k: [round(p[0] + pad, 1), round(p[1] + pad, 1)] for k, p in e['points'].items()}, bytes=os.path.getsize(path))
    f.seek(0); f.truncate(); f.write(json.dumps(d, indent=1, sort_keys=True))
print('padded %s %dx%d q%d %.0f kB' % (fn, out.width, out.height, q, os.path.getsize(path) / 1024))
