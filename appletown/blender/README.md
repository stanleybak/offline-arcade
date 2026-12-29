# Appletown rendered art (Blender)

Buildings, trees and decorations are small 3D models written as Python scripts, rendered by Blender 4.0 (Cycles, CPU)
from the game's exact angle, and saved as WebP sprites with a soft ground shadow. `js/art_render.js` loads them into
`ART[type]`; `dev/render.html` shows them on the tile grid.

| file | what it is |
|---|---|
| `kit.py` | the modelling and rendering kit (`from kit import *`); the list of functions is at its top |
| `post.py` | finishing step run by the kit with `~/.venv/bin/python3` (Pillow): shadow tint, colour grade, crop, WebP, `sprites.json` |
| `build.py` | batch runner: renders what changed |
| `cottage.py`, `trees.py`, `barn.py` | the first sprites; copy one to start a new building |
| `calib.py`, `calib_check.py` | camera calibration render and its measurement |
| `parts.py` | a test picture of the kit parts the first sprites do not use (not game art) |
| `../img/` | output: `<type>_<variant>.webp` and `sprites.json` |

## Render

```
~/.venv/bin/python3 appletown/blender/build.py              # everything that changed (script, kit.py or post.py)
~/.venv/bin/python3 appletown/blender/build.py cottage      # one type;  cottage_1 = one variant;  --force, --list, --jobs N
env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P appletown/blender/cottage.py -- cottage 1    # one script directly
```

Then open `http://127.0.0.1:8769/appletown/dev/render.html` (parameters are listed at the top of that file).
Each Blender process is capped at 8 GB and uses 6 threads; `build.py` runs 2 at once (at most 4).
`APPLETOWN_SAMPLES=64` gives a quick draft; `APPLETOWN_KEEP_PNG=<dir>` also keeps a PNG of each sprite.
This Blender has no denoiser: noise is controlled by the sample count (160), soft lights and clamping.

## Add a building

1. Copy `cottage.py` to `<name>.py`. Keep the three lines at the top and set the header `# SPRITES: <type>:<variants>`
   (`<type>` is the key in `js/data.js` `B`).
2. Write `def build(v):` with kit functions and end the file with `run(<type>=(w, h, variants, build))`, where `w, h`
   is the footprint from `data.js`.
3. Model in game coordinates: the footprint is `x` in `[0, w]`, `y` in `[0, h]`, `(0, 0)` is the north corner, `z` is up,
   all in tiles (one unit of height is 39.19 map pixels). `+x` runs down-right on screen and `+y` down-left. The lit
   wall is `'L'` (the `+y` face), the shaded wall is `'R'` (the `+x` face). Keep walls 0.2 to 0.4 tile inside the
   footprint and dress the strip in front of them; everything on the ground must stay inside the footprint.
4. Typical order: `b = walls(...)`, `r = roof_gable(b, ...)`, `chimney(...)`, `door(b, 'L', u, ...)`,
   `window(b, 'R', u, z, ...)`, then the plot: `paving`, `fence`/`hedge`/`stone_wall`, `bush`, `flower_bed`, props, `tufts`.
5. Name the places code will need with `mark('name', x, y, z)` or by returning `{'name': (x, y, z)}` from `build`
   (`chimney` marks `smoke`, `door` marks `door`, `lamp` marks `lamp`). They appear in `sprites.json` in image pixels
   and in the game as `ART[type].points[variant].name = {x, y}` in map pixels relative to the sprite's anchor.
6. Render it, look at it in `dev/render.html` at 1x (the size in the game) and 2x, and change it until it reads well small.

Materials are strings `'kind:colour'`, for example `'plaster:wall.cream'`, `'board:wall.barnRed'`, `'roof:teal'`,
`'paint:#aabbcc'`. Colours are the names in `dev/STYLE.md`. Use `seed(n)` / the variant number so variants differ.

## Geometry and look (fixed in kit.py)

- Camera: orthographic, 30 degrees above the horizon, turned 45 degrees; one tile is one unit; `SCALE = 3`, so a tile is
  192 x 96 image pixels and the game draws the image at one third. `calib_check.py` measures the render against
  `X = (tx - ty) * 32, Y = (tx + ty) * 16 - z`: within 1 image pixel (0.33 map pixel).
- `sprites.json`: per type `w, h` and `variants[]`, each `{file, pw, ph, ax, ay, points, bytes, seconds}`; `ax, ay` is the
  footprint's north corner at ground level, in image pixels; divide everything by `scale` for map pixels.
- Light: a warm key sun from the upper left that throws the short shadow down-right, a shadowless warm wash on the
  left wall, a shadowless cool fill on the right wall, sky light with a little ground bounce, and ambient occlusion mixed
  into every material as a violet darkening. Standard view transform; `post.py` adds a little saturation and warmth
  and tints the shadow `#1d2340`.
