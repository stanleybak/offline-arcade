# decor_post.py png type variant [pad] : second finishing step for the decor sprites, run by decor_lib.render_decor after
# kit's post.py with ~/.venv/bin/python3 (Pillow, numpy, scipy). Takes the cropped, graded PNG that post.py keeps and
#   1. smooths the ground shadow (the pixels in the game's shadow colour) so the undenoised render leaves no grain in it,
#   2. fades the shadow to exactly zero: alpha below LO is removed and the ramp up to HI is eased, so no faint haze
#      reaches the picture's edge,
#   3. crops to what is left and adds `pad` transparent pixels on every side, so no antialiased fringe is cut,
# then saves the WebP again and moves the anchor and the named points in img/sprites.json to match.
import sys, os, json, fcntl
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
png, typ, var = sys.argv[1], sys.argv[2], int(sys.argv[3]); pad = int(sys.argv[4]) if len(sys.argv) > 4 else 3
SHADOW = (0x1d, 0x23, 0x40); LO, HI, SIGMA, QUALITY = 9, 30, 2.2, 88
IMG = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img'))
im = np.asarray(Image.open(png).convert('RGBA')).astype(np.float32); rgb, a = im[:, :, :3], im[:, :, 3]
S = np.array(SHADOW, np.float32); k = rgb.sum(axis=2) / S.sum()                             # post.py leaves the shadow in two near tones (S and 0.8 S)
sh = (np.abs(rgb - k[:, :, None] * S).max(axis=2) <= 2.5) & (k > .76) & (k < 1.04) & (a < 252)   # pure shadow pixels
rgb = np.where(sh[:, :, None], S, rgb)                                                    # one shadow colour, so no colour grain either
m = np.pad(sh.astype(np.float32), 12, constant_values=1); am = np.pad(a * sh, 12)           # beyond the picture: shadow of alpha 0
smooth = (gaussian_filter(am, SIGMA) / np.maximum(gaussian_filter(m, SIGMA), 1e-6))[12:-12, 12:-12]   # mean over shadow pixels only, so contact shadows stay dark
t = np.clip((smooth - LO) / (HI - LO), 0, 1); smooth = smooth * t * t * (3 - 2 * t)
a2 = np.where(sh, smooth, a); a2[a2 < 1.5] = 0
out = np.dstack([rgb, a2]).round().clip(0, 255).astype(np.uint8); o = Image.fromarray(out, 'RGBA')
box = o.getchannel('A').point(lambda v: 255 if v > 0 else 0).getbbox() or (0, 0, o.width, o.height); o = o.crop(box)
res = Image.new('RGBA', (o.width + 2 * pad, o.height + 2 * pad), (0, 0, 0, 0)); res.paste(o, (pad, pad)); dx, dy = pad - box[0], pad - box[1]
fn = '%s_%d.webp' % (typ, var); path = os.path.join(IMG, fn)
with open(os.path.join(IMG, 'sprites.json'), 'a+') as f:
    fcntl.flock(f, fcntl.LOCK_EX); f.seek(0); d = json.loads(f.read()); e = d['sprites'][typ]['variants'][var]
    if e['pw'] != im.shape[1] or e['ph'] != im.shape[0]: sys.exit('decor_post: %s does not match sprites.json' % png)
    res.save(path, 'WEBP', quality=QUALITY, method=6, alpha_quality=100, exact=False)
    e.update(pw=res.width, ph=res.height, ax=e['ax'] + dx, ay=e['ay'] + dy, points={k: [round(p[0] + dx, 1), round(p[1] + dy, 1)] for k, p in e['points'].items()}, bytes=os.path.getsize(path))
    f.seek(0); f.truncate(); f.write(json.dumps(d, indent=1, sort_keys=True))
if os.environ.get('DECOR_KEEP_PNG'): res.save(os.path.join(os.environ['DECOR_KEEP_PNG'], fn[:-5] + '.png'))
print('%s %dx%d anchor %d,%d %.0f kB' % (fn, res.width, res.height, e['ax'], e['ay'], os.path.getsize(path) / 1024))
