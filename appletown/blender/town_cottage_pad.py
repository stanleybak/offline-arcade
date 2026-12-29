# town_cottage_pad.py : re-renders the three cottages from cottage.py UNCHANGED, with the 4 px transparent margin the town
# sprites use (the tight crop left the chimney tops touching the image edge). No SPRITES header on purpose: build.py keeps
# rendering cottages from cottage.py; run this one directly:  blender -b -P appletown/blender/town_cottage_pad.py -- cottage
# Note: a later build.py render of cottage.py writes the tight crop again; run this after it.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, town_parts
_src = open(os.path.join(kit.HERE, 'cottage.py')).read(); _i = _src.rindex('\nrun('); _g = {'__file__': os.path.join(kit.HERE, 'cottage.py'), '__name__': 'cottage_models'}
exec(compile(_src[:_i], 'cottage.py', 'exec'), _g)            # the models, without cottage.py's own run()
_run = _src[_i + 5:].strip()[:-1]                       # e.g. cottage=(2, 2, 3, cottage)
_types = eval('dict(' + _run + ')', _g)
town_parts.run(glass=False, **_types)
