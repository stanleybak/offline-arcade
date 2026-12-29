# icons_post.py meta.json : finishing step for one rendered icon. Run by icons_kit.render_icon with ~/.venv/bin/python3 (Pillow).
# Grades the colours like post.py, scales the object so its longer side fills meta.fill of the frame (every icon the same;
# fill 0 keeps the camera's frame, used by the portraits), lays a short soft blue-violet contact shadow under it, slightly to
# the right as on the building sprites (meta.shadow 0: none), writes img/icons/<name>.webp and records it in
# img/icons.json  ({"size": 256, "icons": {name: {file, w, h, bytes}}}).
import sys, os, json, fcntl
from PIL import Image, ImageEnhance, ImageDraw, ImageFilter
m = json.load(open(sys.argv[1])); im = Image.open(m['png']).convert('RGBA'); R = im.width; S = m['size']; K = 2
SHADOW = (0x23, 0x2a, 0x66); SAT = 1.14; CONTRAST = 1.05; WARM = (1.02, 1.0, 0.965); QUALITY = 90

r, g, b, a = im.split(); rgb = Image.merge('RGB', (r, g, b))
rgb = ImageEnhance.Color(rgb).enhance(SAT); rgb = ImageEnhance.Contrast(rgb).enhance(CONTRAST)
rgb = Image.merge('RGB', [ch.point(lambda v, k=k: min(255, int(v * k + .5))) for ch, k in zip(rgb.split(), WARM)])
im = Image.merge('RGBA', (*rgb.split(), a))
W = S * K; hull = m['hull']                                   # work at K times the final size
bb = a.point(lambda v: 255 if v > 10 else 0).getbbox()
if m.get('fill') and bb:
    bw, bh = bb[2] - bb[0], bb[3] - bb[1]; k = m['fill'] * W / max(bw, bh); nw, nh = max(1, round(bw * k)), max(1, round(bh * k))
    ox, oy = (W - nw) // 2, (W - nh) // 2
    obj = Image.new('RGBA', (W, W), (0, 0, 0, 0)); obj.paste(im.crop(bb).convert('RGBa').resize((nw, nh), Image.LANCZOS).convert('RGBA'), (ox, oy))
    hull = [((x - bb[0]) * k + ox, (y - bb[1]) * k + oy) for x, y in hull]
else:
    k = W / R; obj = im.convert('RGBa').resize((W, W), Image.LANCZOS).convert('RGBA'); hull = [(x * k, y * k) for x, y in hull]
PAD = W // 6; B = W + 2 * PAD                                # compose on a padded canvas so a shadow that runs past the frame is seen whole
sh = Image.new('L', (B, B), 0)
if m['shadow'] and len(hull) >= 3:
    cx = sum(p[0] for p in hull) / len(hull); cy = sum(p[1] for p in hull) / len(hull); q = m.get('shrink', .84)
    ImageDraw.Draw(sh).polygon([(PAD + cx + (x - cx) * q + W * .022, PAD + cy + (y - cy) * q + W * .004) for x, y in hull], fill=255)
    sh = sh.filter(ImageFilter.GaussianBlur(W * .016)).point(lambda v: int(v * m['shadow']))
big = Image.new('RGBA', (B, B), SHADOW + (0,)); big.putalpha(sh); ob = Image.new('RGBA', (B, B), (0, 0, 0, 0)); ob.paste(obj, (PAD, PAD)); big = Image.alpha_composite(big, ob)
ub = big.getchannel('A').point(lambda v: 255 if v > 3 else 0).getbbox(); mg = round(W * .012); x0 = y0 = PAD
if ub and m['shadow']:                                       # keep object and shadow inside the frame: slide first, shrink only if they cannot fit
    uw, uh = ub[2] - ub[0], ub[3] - ub[1]; lim = W - 2 * mg
    if max(uw, uh) > lim:
        k2 = lim / max(uw, uh); big = big.convert('RGBa').resize((round(B * k2), round(B * k2)), Image.LANCZOS).convert('RGBA'); ub = [v * k2 for v in ub]; x0 = y0 = PAD * k2
    x0 = min(max(x0, ub[2] + mg - W), ub[0] - mg); y0 = min(max(y0, ub[3] + mg - W), ub[1] - mg)
out = big.crop((round(x0), round(y0), round(x0) + W, round(y0) + W))
out = out.convert('RGBa').resize((S, S), Image.LANCZOS).convert('RGBA')
os.makedirs(m['out'], exist_ok=True); fn = m['name'] + '.webp'; path = os.path.join(m['out'], fn)
out.save(path, 'WEBP', quality=QUALITY, method=6, alpha_quality=95, exact=False)
with open(m['json'], 'a+') as f:
    fcntl.flock(f, fcntl.LOCK_EX); f.seek(0); txt = f.read(); d = json.loads(txt) if txt.strip() else {}
    d['size'] = m['size']; d.setdefault('icons', {})[m['name']] = dict(file='icons/' + fn, w=out.width, h=out.height, bytes=os.path.getsize(path))
    f.seek(0); f.truncate(); f.write(json.dumps(d, indent=1, sort_keys=True))
print('%s %dx%d %.1f kB' % (fn, out.width, out.height, os.path.getsize(path) / 1024))
