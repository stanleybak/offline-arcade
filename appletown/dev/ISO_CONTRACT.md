# Appletown: the angled-view overhaul, build contract

Appletown is an ORIGINAL farm-and-town game (see `../js/data.js`, `../js/game.js`). Today it is drawn straight-on and flat.
This overhaul redraws it in an angled (isometric) view so the town has depth, structure, density and motion: buildings as
solid shapes with two lit walls and a roof, real roads, a river with a bridge, dressed plots, vehicles, boats and many small
moving things. The rules of the game, its data and its saved towns do not change.

It must stay original. Do not copy any existing game's buildings, vehicles, characters, layouts or screens; invent every
design. No emoji in the map art any more (goods icons in panels and speech bubbles may stay emoji): crops, animals, people,
trees and fountains are all drawn in code.

Plain JavaScript, classic scripts, canvas 2D, no build step, no libraries, no network. Phones and tablets, 60 fps.

## Files and owners (edit ONLY your own files; never commit or push)

| File | Owner | Contents |
|---|---|---|
| `dev/STYLE.md`, `js/isokit.js`, `dev/kit.html` | art director | the look, and `K`, the shared drawing toolkit |
| `js/game.js`, `js/data.js`, `index.html`, small edits to `js/dig.js`, `js/puzzle.js` | render engineer | the angled map, input, sorting, river and road rules |
| `js/art_town.js`, `dev/town.html` | town artist | homes, civic buildings, hall, market, dig site, puzzle hut |
| `js/art_farm.js`, `dev/farm.html` | farm artist | field and crops, workshops, barn, mill, animal pens and animals |
| `js/art_land.js`, `dev/land.html` | land artist | ground, roads, river, bridge, trees, decorations, forest, plot dressing |
| `js/life.js`, `dev/life.html` | life animator | townsfolk, vehicles, boats, birds, butterflies |

Script order in `index.html`: data, isokit, art_land, art_town, art_farm, game, dig, puzzle, life. The old `js/art.js` is
retired by the render engineer once the new files exist. Each part must tolerate the others being absent.

## Geometry (fixed; everyone uses exactly this)

- The map is a grid of tiles, `MAP = 48` square, tile coordinates `(tx, ty)`, as today. A building's `x, y` is its north
  (top) tile and it covers `w` tiles along +x and `h` tiles along +y.
- Projection: `TW = 64`, `TH = 32`. A point at tile coordinates `(tx, ty)` and height `z` (in pixels, up) is drawn at
  `X = (tx - ty) * 32`, `Y = (tx + ty) * 16 - z`. So +x runs down-right, +y runs down-left. One tile is a 64 x 32 diamond.
- A building of footprint `w x h` shows three faces: its top or roof, its **left wall** (the face that looks
  down-left, along the footprint's far +y side) and its **right wall** (the face that looks down-right, along its far +x side). One wall storey is about 26 px high.
- Light comes from the upper left: roofs and tops are brightest, the left wall is lit, the right wall is in shade, and
  everything casts a soft shadow on the ground down-right.
- Depth of a point is `tx + ty` (larger is nearer the viewer). 

## K, the toolkit (art director writes it; everyone draws with it)

`K.TW, K.TH, K.pt(tx, ty, z) → {x, y}` relative to the art origin.
`K.sprite(w, h, up, fn) → {c, ax, ay, w, h}`: makes a cached canvas for a `w x h` footprint whose art rises at most `up`
px; calls `fn(g)` with the origin at the screen position of the footprint's north corner `(0,0,0)`; rendered at 2x for
crispness. The engine draws it with the anchor on the building's north corner. Also the shape helpers the artists need:
lit boxes and prisms, gable, hip, gambrel and flat roofs with shingle or tile texture, walls with planks, bricks or plaster,
windows, doors, awnings and signs placed on either wall, chimneys, cylinders and cones, fences along tile edges, ground
shadows, plus colour helpers (shade, mix), a seeded random function, and `K.icon(g, emoji, x, y, size)` for bubbles.
`dev/STYLE.md` gives the palette, line and shading rules. Read the toolkit source for exact signatures.

## Art (town, farm and land artists)

```
ART[type] = {
  variants: n,                       // optional; the engine uses variant = id % n so a street is not identical houses
  sprite(variant) → K sprite,        // the static picture, cached
  dyn(g, e, t, now)                  // optional; drawn right after the sprite each frame, origin at the same anchor:
}                                    // moving parts and state (crops, animals, sails, smoke, lights, flags, water)
```
`e` is the building from `S.ents`: fields have `e.crop`, `e.t0` (ripe when `now >= e.t0 + CROPS[e.crop].t * 1000`); pens
have `e.a = [{t0}]` per animal (hungry when `t0` is 0, ready when `now >= t0 + B[type].t * 1000`); shops have `e.q`
(working when non-empty) and `e.rdy`. `type` keys and footprints are those in `data.js` `B` (keep 'path' as the key for roads).
Draw each crop as its own plant through growth stages, each animal as its own little creature with idle and busy motion.

```
LAND.drawGround(g, v)      // grass, forest floor, water, banks, roads, bridge for the visible area, under everything
LAND.sprites(v, out)       // push {d: depth, draw(g)} for standing things the engine must depth-sort with buildings:
                           // forest-edge trees, reeds, for-sale signs, and the dressing (fence, hedge, garden, path) of plots
LAND.invalidate()          // called by the engine when land, roads or buildings change
v = { x0, y0, x1, y1,      // visible rectangle in map pixels (the X, Y above)
      t, now, land(tx,ty) /*owned?*/, water(tx,ty), road(tx,ty), ent(tx,ty) /*building or null*/, buyable(cx,cy), cost }
```
The ground must be cached (for example one canvas per 8 x 8 tile block) so a frame is a few drawImage calls.

## Engine (render engineer)

Provides the globals above to `LAND` and `LIFE`, plus `ISO.toScreen(tx, ty, z)`, `ISO.toTile(X, Y)`, `isWater(tx, ty)`,
`isRoad(tx, ty)`, and keeps every existing global (`S, B, E, occ, MAP, CH, landOK, pop, GOODS, CROPS, MINI, LIFE, ...`).
- A river crosses the map just south of the starting clearing, with gentle bends. Water tiles cannot be built on, except
  that a road placed on water becomes a bridge. A saved town with a building on a water tile has it moved to the nearest
  free spot on load. Roads replace the old paths (same `path` type, renamed "Road" in the build menu).
- Draw order each frame: `LAND.drawGround`; then one depth-sorted pass over buildings (sprite, then `dyn`), `LAND.sprites`
  and `LIFE` sprites; then bubbles, the placement ghost, floating texts and effects. Multi-tile buildings must sort
  correctly against each other and against walkers and vehicles.
- Taps and drags work on the angled map: tap a building anywhere on its picture (walls and roof, not just its footprint),
  drag across fields to plant and harvest, place and move with a ghost that shows the footprint diamond.
- If an art part is missing, draw plain lit boxes from `K` so the game always runs.

## LIFE (life animator)

`LIFE.push({ update(dt), sprites(v, out) })` where `sprites` pushes `{d, draw(g)}` in map pixels for the engine to sort.
Townsfolk walk on grass and prefer roads and pavements; vehicles (delivery van, small cars, a tractor near fields, a
bicycle) drive on roads keeping to one side and stopping at the order stall and shops; a boat or two drifts along the
river; birds and butterflies. Numbers scale with population. Nothing is saved.

## Testing

A server is running at http://127.0.0.1:8769 (repo root; do not start another); the game is at `/appletown/`. Run pages with
`WS=915,412 ~/.venv/bin/python3 /home/stan/repositories/offline-arcade/tests/drive.py OUT.png URL SECONDS "JS at end" "JS at start"`
(true viewport size; prints console errors as CONSOLE lines, ignore AudioContext, vibrate and "Banner not shown"; saves a
screenshot you MUST view with the Read tool). `tests/appletown_play.js` is a scripted play-through that must still pass
(it uses `window.__t`). Keep runs under 20 seconds, never leave Chrome running, use `~/.venv/bin/python3`, and keep scratch
files in `/tmp/claude-1000/s/591269851923/scratchpad/iso/<your-role>/`.
