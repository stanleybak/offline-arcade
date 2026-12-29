# Nibbleton models

Blender scripts that build every swallowable object of the town as a small GLB, and `../models/models.json`.
Made for Blender 4.0.2. Nothing is downloaded and no image textures are used.

## Build

From the repo root, one Blender at a time:

    flock /tmp/nibbleton-blender.lock env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G \
      blender -b -P nibbleton/blender/build.py                  # all models
    ... blender -b -P nibbleton/blender/build.py -- bench duck  # only these; models.json keeps the others

`build.py` writes `nibbleton/models/<name>.glb` and rewrites `models.json` (through a temporary file, so a reader never
sees half a file). It prints one line per model and a WARNING if a model's measured tier differs from the tier it was
designed for, or if it is over the triangle limit (1,500 for tiers 0 to 2, 4,000 for tiers 3 and 4).

## Check

    ~/.venv/bin/python3 nibbleton/blender/check_glb.py

Parses every GLB without Blender: header and chunks, one scene, one node, one mesh, one triangle primitive with
POSITION, NORMAL and COLOR_0, no textures, origin on the ground at the footprint centre, and `fit`, `size` and `tier`
in models.json against the vertices. Prints the totals and exits 1 on any failure.

## Contact sheets

    blender -b -P nibbleton/blender/sheet.py -- RAW.png [--cols N] [--cell METRES] name name ...
    ~/.venv/bin/python3 nibbleton/blender/sheet_labels.py RAW.png OUT.png
    ~/.venv/bin/python3 nibbleton/blender/sheet_labels.py --stack ALL.png A.png B.png ...

`sheet.py` imports the built GLBs back into Blender (so the sheet shows what the game loads), stands them in a grid at
one scale on a green ground and renders them with Cycles from a tilted orthographic camera. `sheet_labels.py` (needs
Pillow) writes name, tier, fit and triangle count under each model.

## Files

- `kit.py`: the primitives (box, lathe, cylinder, rod, sphere, lumpy ball, prism, torus, boat hull), building helpers
  (walls, windows, doors, gable roof, awning, wheels, railing), the palette, the model registry and the GLB writer.
- `models_small.py` (tiers 0 and 1), `models_mid.py` (tiers 2 and 3), `models_big.py` (tier 4): one function per model,
  registered with `@model(tier, kind, districts, clock=None)`.

## Conventions

- Modelling space is Blender's: z up, the front of a model faces -y, metres. The GLB has +Y up, the front toward +Z,
  the origin on the ground at the centre of the footprint's bounding box.
- One mesh and one primitive per GLB, so a model can be drawn with one InstancedMesh. Colour is in COLOR_0 (linear
  RGBA, 8 bits, normalised); the single material is white, roughness 0.85, metallic 0. The engine must use vertex colours.
- Normals are written per part: flat for hard edges, shared across faces that meet below the part's smoothing angle.
- `fit` is the largest horizontal distance of any vertex from the origin; the tier comes from it (0.5, 1, 2, 4 m).
- All shapes and colour schemes are the game's own. No brand, logo, character or other game's design is used.
