# Bushelby rendered art (Blender)

Every picture in the game is a small 3D model written as a Python script and rendered by Blender 4.0 (Cycles, CPU, no
denoiser) from the game's angle. The scripts borrow Appletown's kit (`../../appletown/blender/kit.py`, `icons_kit.py`
and the goods models in `icons_goods.py`), so the camera, lights and materials are the same as the town's.

| file | what it renders |
|---|---|
| `bk.py` | helper: imports the kit, `shot(sheet, name)` renders the current model to a raw PNG plus anchor data |
| `people.py` | the farmhand, the helper and three customers: 8 directions, one standing frame and a 6-frame walk each (sheets `hand`, `help`, `c1`, `c2`, `c3`) |
| `garden.py` | beds, the four growth stages of six crops, stall counter and awning, fence, hedge, gate, trees, shed, pads, tray, ground pieces (sheet `garden`); carried goods, coins and upgrade pictures (sheet `items`) |
| `shop.py` | the grocery room, a shelf unit, a pallet and the till (sheet `shop`) |
| `pack.py` | finishing step (Pillow): shadow tint and colour grade as in Appletown's `post.py`, crop, pack each sheet to `../img/<sheet>.webp`, write `../img/atlas.json` |

```
S=/tmp/claude-1000/s/591269851923/scratchpad/garden           # raw renders go to $BUSHELBY_RAW (default: $S/raw)
flock $S/blender.lock env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P bushelby/blender/garden.py -- counter awning
~/.venv/bin/python3 bushelby/blender/pack.py garden          # no sheet names: every sheet found in the raw folder
```

Names after `--` are prefixes of sprite names (none: everything in that script). Run one Blender at a time.
`pack.py` needs the raw pictures of a whole sheet, so after the scratch folder has been cleared render the whole
script again before packing. `../img/icons/` holds 128-pixel copies of the Appletown icons the page uses.
