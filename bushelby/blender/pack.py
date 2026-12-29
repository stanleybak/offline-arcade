# pack.py [sheet ...] : finishing step for Bushelby's sprites, run with ~/.venv/bin/python3 (needs Pillow).
# Reads the raw renders that bk.shot() left in $BUSHELBY_RAW/<sheet>/, gives each the same finish as Appletown's
# post.py (ground shadow tinted #1d2340, a little more saturation, contrast and warmth), crops it to its content,
# packs the sprites of a sheet into ../img/<sheet>.webp and records all of them in ../img/atlas.json:
#   sheets: [file, ...]     sprites: name -> [sheet index, x, y, w, h, anchor x, anchor y, scale, {point: [x, y]}]
# Anchor and points are in image pixels relative to the sprite's own corner; divide by scale for map pixels.
import sys, os, json, glob
from PIL import Image, ImageEnhance, ImageChops
HERE = os.path.dirname(os.path.abspath(__file__)); IMG = os.path.normpath(os.path.join(HERE, '..', 'img'))
RAW = os.environ.get('BUSHELBY_RAW', '/tmp/claude-1000/s/591269851923/scratchpad/garden/raw')
SHADOW = (0x1d, 0x23, 0x40); SHADOW_GAIN = 0.92; SAT = 1.14; CONTRAST = 1.05; WARM = (1.02, 1.0, 0.965); ALPHA_CUT = 4; FLOOR = 13
QUALITY = {'default': 80, 'hand': 76, 'help': 72, 'c1': 72, 'c2': 72, 'c3': 72}; MAXW = 2048; GAP = 2
ALPHA_Q = 70                         # lossy alpha: otherwise the soft shadows cost most of the bytes

def finish(im):
    r, g, b, a = im.split()
    mx = ImageChops.lighter(ImageChops.lighter(r, g), b); isobj = mx.point(lambda v: 255 if v > 5 else int(v * 51))
    rgb = Image.merge('RGB', (r, g, b)); rgb = ImageEnhance.Color(rgb).enhance(SAT); rgb = ImageEnhance.Contrast(rgb).enhance(CONTRAST)
    rgb = Image.merge('RGB', [ch.point(lambda v, k=k: min(255, int(v * k + .5))) for ch, k in zip(rgb.split(), WARM)])
    rgb = Image.composite(rgb, Image.new('RGB', im.size, SHADOW), isobj)
    a = Image.composite(a, a.point(lambda v: int(max(0, v - FLOOR) * 255 / (255 - FLOOR) * SHADOW_GAIN)), isobj)
    return Image.merge('RGBA', (*rgb.split(), a)), a

def pack(sheet):
    items = []
    for jf in sorted(glob.glob(os.path.join(RAW, sheet, '*.json'))):
        m = json.load(open(jf)); im, a = finish(Image.open(jf[:-5] + '.png').convert('RGBA'))
        box = a.point(lambda v: 255 if v > ALPHA_CUT else 0).getbbox() or (0, 0, 1, 1)
        items.append((m, im.crop(box), box))
    items.sort(key=lambda t: (-t[1].height, t[0]['name']))
    x = y = rowh = 0; W = 0; place = []
    for m, im, box in items:
        if x + im.width > MAXW: x = 0; y += rowh + GAP; rowh = 0
        place.append((x, y)); x += im.width + GAP; rowh = max(rowh, im.height); W = max(W, x)
    H = y + rowh; out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); recs = {}
    for (m, im, box), (px, py) in zip(items, place):
        out.paste(im, (px, py))
        recs[m['name']] = [px, py, im.width, im.height, round(m['ax'] - box[0], 1), round(m['ay'] - box[1], 1), m['scale'],
                           {k: [round(p[0] - box[0], 1), round(p[1] - box[1], 1)] for k, p in m['points'].items()}]
    fn = sheet + '.webp'; path = os.path.join(IMG, fn); os.makedirs(IMG, exist_ok=True)
    out.save(path, 'WEBP', quality=QUALITY.get(sheet, QUALITY['default']), method=6, alpha_quality=ALPHA_Q, exact=False)
    jp = os.path.join(IMG, 'atlas.json'); d = json.load(open(jp)) if os.path.exists(jp) else {'sheets': [], 'sprites': {}}
    if fn not in d['sheets']: d['sheets'].append(fn)
    si = d['sheets'].index(fn); d['sprites'] = {k: v for k, v in d['sprites'].items() if v[0] != si}
    for k, v in recs.items(): d['sprites'][k] = [si] + v
    json.dump(d, open(jp, 'w'), separators=(',', ':'), sort_keys=True)
    print('%s  %dx%d  %d sprites  %.0f kB' % (fn, W, H, len(items), os.path.getsize(path) / 1024))

for s in (sys.argv[1:] or sorted(os.listdir(RAW))): pack(s)
