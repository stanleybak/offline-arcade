# Appletown art direction

Appletown is a sunny storybook town seen from an angle. Colours are saturated and warm, shapes are chunky and a little
toy-like, and every building has enough detail that a player wants to look at it twice. All of the art is drawn in code
with `K` (`js/isokit.js`). Open `dev/kit.html` to see every rule on this page drawn, including three finished sample
buildings whose source you should copy from.

Every design is our own. Do not copy a building, vehicle, character, layout or screen from any existing game.

## 1. Geometry in one paragraph

A tile is a 64 x 32 diamond. `K.pt(tx, ty, z)` gives the screen point `((tx - ty) * 32, (tx + ty) * 16 - z)`. Positions on
the ground are in tiles, heights are in pixels, and sizes of things fixed on a wall are in wall pixels (32 px is one tile
along the wall). One storey is 26 px (`K.STOREY`); for true proportions one tile of length equals 39 px of height
(`K.ZT`). A building shows its **left wall** `'L'` (plane `ty = y + h`), its **right wall** `'R'` (plane `tx = x + w`) and
its roof.

Leave a margin. A building's walls stand 0.1 to 0.25 tile inside its footprint, so that roofs can overhang and the plot
has room for steps, pots and a fence. A 2 x 2 house has walls of about 1.6 x 1.4 tiles.

## 2. Palette

All of these are in `K.PAL` under the same names. Use the names, so that a later change to a value reaches every sprite.

**Roofs** (`K.PAL.roof`). Neighbouring buildings should use different families, so that a street has several roof colours.

| name | hex | use |
|---|---|---|
| terracotta | `#e2603a` | clay tiles, the default house roof |
| poppy | `#d8433c` | red tiles, domes, kiosks |
| honey | `#eba53a` | golden shingles |
| straw | `#e3ba55` | thatch, hay |
| teal | `#2fa69a` | painted shingles |
| sky | `#5b86cf` | blue slate |
| plum | `#8d5cab` | purple slate, shops |
| moss | `#6ea843` | green shingles |
| rose | `#e7799b` | pink tiles |
| cocoa | `#8c5a3d` | wooden shingles |
| slate | `#636a82` | grey slate, metal, flat roof decks |
| verdigris | `#5bbba2` | copper domes and metal |

**Walls** (`K.PAL.wall`).

| kind | names and hex |
|---|---|
| plaster | cream `#fff0cc`, white `#fbf6ea`, butter `#ffdf8a`, peach `#ffc79f`, pink `#ffb2b9`, mint `#bde8c5`, sky `#bbe0f5`, lilac `#d8c5f2` |
| brick | brick `#cf6a4b`, brickTan `#dba36c`, brickRose `#e08a7a` |
| stone | stone `#cbc3b4`, stoneWarm `#dccaa6`, stoneBlue `#aab6c8` |
| timber | wood `#c98a52`, woodDark `#8b5a34`, woodPale `#e3b57c` |
| painted boards | barnRed `#c9432f`, boardWhite `#f7f2e4`, boardBlue `#6eaadb`, boardGreen `#78b95a`, boardYellow `#f6cf4f`, boardTeal `#4fb8ad` |

**Trim** (`K.PAL.trim`): cream `#fff8e6` (window frames, eave boards), white `#ffffff`, wood `#6b4630` (beams, sign
frames), woodLight `#a8743f`, iron `#3d4a5c`, gold `#f6c453`, stone `#e2dccd` (steps, sills, chimney caps).

**Doors and shutters** (`K.PAL.door`): red `#e4572e`, blue `#2e86c9`, green `#3ba55d`, yellow `#f2b632`, purple
`#7c50a6`, teal `#17a2a2`, wood `#9a6236`, pink `#ef6f9a`. A door should contrast with its wall. Shutters repeat the
door colour or the roof colour.

**Ground** (`K.PAL.ground`).

| name | hex | | name | hex |
|---|---|---|---|---|
| grassLight | `#9dd858` | | road | `#858a9c` |
| grass | `#7dc845` | | roadDark | `#6f7488` |
| grassDark | `#5fae38` | | roadLine | `#f6efd6` |
| soil | `#a8703f` | | pavement | `#e6dac4` |
| soilDark | `#8a5630` | | pavementEdge | `#c9baa1` |
| soilLight | `#c48f58` | | cobble | `#b9b2a6` |
| sand | `#f1dc9c` | | water1 (shallow) | `#84e0f0` |
| dirt (footpath) | `#dbb47c` | | water2 (middle) | `#45bfe6` |
| bank | `#d8ba7d` | | water3 (deep) | `#2b93d3` |
| | | | foam | `#ecfdff` |

**Foliage** (`K.PAL.leaf`): light `#a9df57`, mid `#6fbf3d`, dark `#3f9338`, deep `#2c7436`, pine `#2f8a57`, pineDark
`#1f6b4a`, hedge `#4f9f3c`, autumn `#f09a36`, blossom `#ff9fc0`, trunk `#8b5a34`, trunkDark `#6b4226`.

**Accents** (`K.PAL.accent`), for flowers, awnings, flags, signs, clothes and vehicles: sun `#ffd23f`, poppy `#ff5a4d`,
sky `#4db8ff`, pink `#ff7fb0`, violet `#9b6bdf`, white `#fffdf5`, gold `#f6c453`, orange `#ff9a3c`, lime `#b6e34a`, glow
`#ffe9a6` (lamp light).

**Glass**: `K.PAL.glass` is a gradient from `#c8efff` (top) to `#62aee0`; lamp-lit glass `K.PAL.glassLit` runs from
`#fff3b0` to `#ffc64a`.

**Line, light and shadow**: ink `#4a2b22`, light `#fffbe6`, dark `#2a1a4a`, ground shadow `#1d2340`.

Colour balance for one building: one wall colour over most of it, one roof colour, one trim colour, and one or two
accents in small amounts (door, shutters, awning, flowers). White or cream trim between wall and roof keeps strong
colours from clashing.

## 3. Shading

Light comes from the upper left of the screen.

| face | recipe | call |
|---|---|---|
| top | base lightened by 0.10 | `K.tone(col, 'T')` |
| left wall | the base colour itself | `K.tone(col, 'L')` |
| right wall | base darkened by 0.22 | `K.tone(col, 'R')` |
| roof slope or any other tilted plane | `K.shade(col, K.light(nx, ny, nz))` | done by every `K.roof*` |
| item fixed on the right wall (frame, door, sign) | darkened by 0.16 | done by `K.window`, `K.door`, `K.sign` |
| round solid | across its width: -0.04 at the left edge, +0.14 at 26 %, -0.06 at 55 %, -0.30 at the right edge | `K.cyl`, `K.cone` |
| ball | radial, +0.36 at a point up and left of centre, falling to -0.36 at the rim | `K.ball` |

"Lightened by a" means mixed a fraction `a` towards warm `#fffbe6`. "Darkened by a" means mixed a fraction `a` towards
violet `#2a1a4a`. `K.shade(col, +a / -a)` does both. Do not lighten with pure white or darken with black or grey, because
that drains the colour and the town stops looking sunny.

`K.light` gives the amount for any unit normal: `0.10 nz - 0.08 hypot(nx, ny) + 0.08 ny - 0.14 nx`. A 45 degree roof
slope that faces left comes out at about +0.07 and one that faces right at about -0.09.

Further depth cues, all built into the helpers:

- **Ambient occlusion.** A wall darkens over its lowest 7 px, from 0 to 26 % of `#2a1a4a`, where it meets the ground
  (`ao`, on by default for walls that start at z = 0).
- **Eave shadow.** Under an overhanging roof the wall darkens over its top 4 to 7 px, from 30 % to 0 (`eave: 5` on
  `K.box` or `K.wall`). Gable walls get a 5 px band at 20 % under the roof edge. An awning darkens the wall below it.
- **Wall gradient.** Every wall is 10 % lighter at the top, fading out by mid height.
- **Roof gradient.** Every slope is 16 % darker at the eave and 16 % lighter at the ridge.
- **Highlight edges.** A light line (`#fffbe6` at 40 to 55 %, 0.8 px) runs along the front edges of every top face,
  the corner between the two walls, each eave and each ridge. Dark lines inside a shape are not used.
- **Recess.** Glass and door leaves carry a 1 px dark line along their top and left edges, and frames cast a 0.8 px
  shadow down-right onto the wall.

**Ground shadow.** Draw it first with `K.shadow(g, {x, y, w, h, up})`. Its shape is the footprint stretched along +tx
(down-right on screen) by 0.32 tile for each 26 px of height, at most one tile; a gable whose ridge runs along +tx gets a
pointed end (`peak`). Round things use `K.shadowRound`. The colour is `#1d2340`. Inside a sprite all shadows are merged
on one layer and laid down once at just under 30 % opacity with a 1.5 px feathered edge, so overlapping shadows never look
darker. Outside a sprite the helpers paint at 20 %.

## 4. Lines

- **Silhouette only.** `K.sprite` adds the outline itself: about 0.7 px, in a darkened version of the colours it
  surrounds (the art with 66 % of `#3a1a24` laid over it). Do not stroke outlines by hand.
- **No lines inside a shape.** Separate inner forms with the three tones, the highlight edges and small cast shadows.
- **Not outlined:** the ground and anything flat on it (draw paving, soil, paths and mats inside `K.ground(g, q => ...)`),
  water, shadows, glows and smoke (`K.over(g, q => ...)` for glows in a sprite), and things drawn each frame in `dyn`.
- Moving characters and vehicles should be drawn as cached `K.sprite` frames, so that they get the same outline.
- Thin dark details (iron railings, bicycle frames, lamp posts) use `#3d4a5c` or `#3b3550`, never black.

## 5. Detail expected on every building

A building is finished when it has all of the following. The three samples in `dev/kit.html` show the level.

1. **Ground shadow**, and a plot: a path or paved apron to the door, drawn on the ground layer.
2. **Walls with a texture** (`plaster`, `brick`, `plank`, `siding`, `stone`, `timber`, `log`) and a **base strip** of
   stone or darker board 4 to 5 px high. Two-storey buildings change material or colour between storeys and have a string
   course between them.
3. **Windows on both visible walls**, each with a frame, glass with two diagonal reflections, glazing bars and a sill.
   At least one window gets shutters, a flower box, curtains or a warm lit pane.
4. **A door** that contrasts with the wall, with a frame, panels or glass, a knob, and one to three steps. Add a lamp,
   an arch or a mat where it suits.
5. **A roof with a texture** that follows the slope (`shingle`, `tile`, `slate`, `thatch`, `metal`, `plank`), an overhang
   of about 0.1 tile, an eave board in the trim colour, and a ridge line. Choose the roof shape for the building's
   character: gable for homes, gambrel for barns, hip or mansard for civic and shop buildings, cone or dome for towers
   and silos, flat with a parapet for workshops.
6. **Something on the roof:** a chimney with a cap and a pot, a dormer, a vent, a weathervane, a flag or a water butt.
7. **A sign or an emblem** on every shop and civic building: a board on the wall, a hanging sign on a bracket, or
   lettering. Text is one or two short words in capitals. Emblems are drawn in code, never emoji.
8. **An awning, porch or lean-to** on shops and stalls.
9. **At least three small props** around it, chosen to say what the building is for: barrels, crates, sacks, hay,
   milk churns, flower pots, planters, benches, lamps, a bicycle, a sign post (`K.barrel`, `K.crate`, `K.sack`, `K.hay`,
   `K.milkCan`, `K.pot`, `K.planter`, `K.bench`, `K.lampPost`, `K.bike`, `K.signPost`), plus plants: a bush, a vine on a
   wall, flowers, grass tufts.
10. **An edge** on at least one side of the plot: a picket or rail fence, a hedge or a low wall.
11. **One moving part** in `dyn`: chimney smoke, a flag, a turning sail or wheel, a swinging sign, washing on a line, a
    cat on the step.

When a type has `variants`, change the wall colour, the roof family, the door colour and one or two props between
variants. Keep the shape of the building the same, so that the type stays recognisable.

Order of drawing inside one sprite: ground layer, shadow, things behind the building (far fences, bushes at the back),
walls, wall details, awnings, roof, things on the roof, then props and near fences from back to front (smaller
`tx + ty` first).

## 6. Scale

| thing | size |
|---|---|
| storey | 26 to 32 px; a single-storey cottage wall is about 30 px so that the door fits under the eave |
| door | 11 x 19 wall px (a person is about 17 px tall) |
| window | 9 to 12 wide, 11 to 14 high, sill 9 to 11 px above the floor |
| roof rise | about 16 to 20 px per tile of half-span; low roofs (under 16 px per tile of span) show their far slope |
| chimney | 0.2 tile square, 10 to 14 px above the roof |
| fence, hedge, low wall | 8 to 11 px high |
| tree | 45 to 60 px; a bush 8 to 14 px |
| lamp post | 34 px |

At phone size one tile is 64 px wide or less, so a detail smaller than 1 px does not show. Check each sprite at 1:1 as
well as zoomed in.

## 7. Movement

The town should never be still, although no single movement should pull the eye away from play.

- **Loops are slow and soft.** Periods of 2 to 6 seconds, eased with sines. Use `K.sway(t, seed, amp)` for wind, so that
  crops, treetops, flags and washing move together and no two are in step (give each its own `seed`).
- **Smoke** rises about 26 px and drifts right (`K.smoke`); it is white at up to 60 % opacity.
- **Flags and awning edges** ripple with a travelling sine (`K.flag`).
- **Working buildings show it:** smoke puffs faster, a lit window flickers between two warm tones, a wheel or sail turns,
  a sign swings two or three degrees.
- **Ready goods bob:** a bubble rises and falls 1.5 px with a period near 2 seconds (`K.bubble`).
- **Animals and people** shift weight, turn their heads, peck or graze on timers of a few seconds; walkers bob 1 px per
  step. Squash and stretch by at most 8 %.
- **Water** moves by sliding two tones of highlight strokes past each other; foam lines follow the banks.
- **Placing and finishing** a building uses one short pop: scale from 0.9 to 1.04 to 1 in about 250 ms.
- Draw moving parts in `dyn` on top of the cached sprite. Do not rebuild a sprite every frame.
- Use the time `t` passed in. Do not call `Math.random` while drawing, because art that changes between frames flickers;
  `K.rng(seed)` gives the same numbers every time.

## 8. Do

- Use `K.PAL` names and `K.shade`, `K.tone`, `K.mix` for every colour.
- Give neighbouring buildings different roof families and wall colours.
- Put the brightest accent (door, awning, flowers) on the lit left wall, where the eye goes first.
- Break up long walls with a porch, a bay, a lean-to or a change of material.
- Vary heights along a street: chimneys, a tower, a tall tree.
- Fill the plot. Bare grass around a building looks unfinished, so add a path, a bed of flowers, a fence or a bush.
- Keep all textures seeded (`seed` option), so that a sprite looks the same each time it is built.
- Look at the sprite at 1:1 on a 412 px wide screen before calling it done.

## 9. Do not

- Do not use black, pure grey or pure white for shading, shadows or lines.
- Do not stroke dark outlines by hand, inside or around shapes.
- Do not use emoji anywhere on the map. Emoji appear only in bubbles and panels, through `K.icon` and `K.bubble`.
- Do not leave a wall, roof or ground area larger than about one tile as a flat fill with no texture.
- Do not draw a box with a hat. Every building needs at least one thing that breaks its outline, such as a chimney, a
  dormer, an awning, a sign or a lean-to.
- Do not reuse one colour scheme for neighbouring building types.
- Do not use gradients that look glossy or airbrushed. Gradients are small helpers for depth; flat tones with crisp
  edges carry the look.
- Do not draw in true perspective, rotate the light, or cast shadows in another direction.
- Do not write long text on signs.
- Do not copy the design of a building, vehicle or character from another game.
