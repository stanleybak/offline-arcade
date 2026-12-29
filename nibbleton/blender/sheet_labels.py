"""Draw the labels on a contact sheet rendered by sheet.py (run with ~/.venv/bin/python3, needs Pillow).

  python3 nibbleton/blender/sheet_labels.py RAW.png OUT.png          label one sheet (name, tier, fit, triangles)
  python3 nibbleton/blender/sheet_labels.py --stack OUT.png A.png B.png ...   stack sheets into one picture
"""
import sys, os, json, struct
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.normpath(os.path.join(HERE, '..', 'models'))


def tris(path):
    b = open(path, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]
    j = json.loads(b[20:20 + n]); acc = j['accessors']
    return sum(acc[p['indices']]['count'] // 3 for m in j['meshes'] for p in m['primitives'])


def font(size):
    for p in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',):
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()


if sys.argv[1] == '--stack':
    ims = [Image.open(p).convert('RGB') for p in sys.argv[3:]]
    w = max(i.width for i in ims)
    out = Image.new('RGB', (w, sum(i.height for i in ims)), (40, 80, 40)); y = 0
    for i in ims: out.paste(i, ((w - i.width) // 2, y)); y += i.height
    out.save(sys.argv[2])
else:
    raw, outp = sys.argv[1], sys.argv[2]
    info = json.load(open(os.path.join(MODELS, 'models.json')))['models']
    meta = json.load(open(raw + '.json'))
    im = Image.open(raw).convert('RGB'); d = ImageDraw.Draw(im)
    f = font(max(13, im.width // 105))
    for l in meta['labels']:
        e = info[l['name']]
        txt = '%s\nT%d  fit %.2f  %d tris' % (l['name'], e['tier'], e['fit'], tris(os.path.join(MODELS, e['file'])))
        box = d.multiline_textbbox((l['x'], l['y']), txt, font=f, anchor='ma', align='center')
        d.rectangle((box[0] - 4, box[1] - 3, box[2] + 4, box[3] + 3), fill=(20, 40, 20))
        d.multiline_text((l['x'], l['y']), txt, font=f, anchor='ma', align='center', fill=(255, 255, 255))
    im.save(outp)
