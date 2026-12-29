# Flingwood: art direction

This is the look of Flingwood, written down so that everyone draws as one hand. The data and the helpers are in
`js/style.js` (`FW.style`, called `S` below). The living style sheet, drawn with those helpers, is `dev/style.html`
(http://127.0.0.1:8769/flingwood/dev/style.html; add `?zoom=2` to inspect detail). When this text and `style.js` disagree,
`style.js` is right; tell the art director.

## 1. The look in one paragraph

A storybook drawn in clean vectors. Flat, confident colour; one warm aubergine ink line around everything you can touch;
hard-edged cel shading from a light at the top left; shadows that drift violet and lights that drift cream; a little paper
grain on the big surfaces. The woodland animals are soft, round and warm. The Tinkers are brass, riveted and angular, with
one round porthole eye. The background is quiet and has no outlines at all, so the eye always knows what can be hit.

Everything is invented for this game. Do not borrow a silhouette, a face, a colour scheme, a screen layout or a tune from
any existing game. In particular: no round birds with heavy brows, no green pigs, no wooden slingshot shaped like a Y (ours
is a bent sapling), no red-yellow-blue hero trio.

## 2. Palette

Every family has three tones. In code: `S.pal.brass` (base), `S.pal.brassShade`, `S.pal.brassHi`, or
`S.fam.brass = {base, shade, hi}`.

| Family | Shade | Base | Highlight | Used for |
|---|---|---|---|---|
| cream | `#E8D3AC` | `#FFF4DC` | `#FFFCF2` | paper, bellies, muzzles, panels |
| snow | `#BCD3EA` | `#F5FAFF` | `#FFFFFF` | snow, the badger's stripe, teeth |
| bark | `#4A2C1A` | `#6E4428` | `#9B6A44` | the sapling sling, panel lips, twigs, acorn caps |
| wood | `#915C2E` | `#CB8D51` | `#F0C388` | wood blocks, crates |
| stone | `#677080` | `#9BA4B0` | `#CDD4DB` | stone blocks |
| glass | `#5FA9C6` | `#A4DDEA` | `#EDFCFF` | glass blocks |
| brass | `#A06A1E` | `#DDA63A` | `#FFE38C` | Tinker bodies |
| copper | `#8E4326` | `#C96F42` | `#F4AB7C` | Tinker trim, keys, pipes, the boss |
| verdigris | `#2A6B76` | `#46A3A8` | `#9FDDD9` | patina plates, the helmet |
| iron | `#453F50` | `#6C6676` | `#A39CAE` | joints, feet, springs, barrel hoops |
| porthole | `#2A7F93` | `#7EE3EE` | `#E6FDFF` | the Tinker eye glass |
| chestnut | `#7F4A26` | `#B9763F` | `#E5A76B` | hedgehog face and paws |
| quill | `#40281F` | `#6B4733` | `#9A6E52` | hedgehog quills |
| russet | `#AB4F1F` | `#E27C3A` | `#FBB272` | squirrel |
| plum | `#4A405E` | `#75698A` | `#A99DBB` | mole |
| charcoal | `#31303D` | `#51505F` | `#85849A` | badger |
| pond | `#2E8C60` | `#58C486` | `#B0F0B8` | frog |
| glow | `#F29A1F` | `#FFD84A` | `#FFF7B8` | firefly lantern |
| leaf | `#3E8B3C` | `#6FBE4F` | `#BCE86F` | leaves on the play field, the "go" button |
| berry | `#A22845` | `#E2475C` | `#FF9094` | boomberries, danger, the pause panel's "Restart" button |
| honey | `#E08A1E` | `#FFC23D` | `#FFEB9C` | stars, score, the primary button |
| acorn | `#8C6A3A` | `#C9A063` | `#EBCB93` | the squirrel's shot |

Single colours:

| Name | Hex | Used for |
|---|---|---|
| ink | `#2E2230` | every silhouette outline and all dark text. Never pure black |
| inkSoft | `#5B4658` | secondary text, the outline of disabled things |
| shadow | `#2A1B3D` | the dark end of `shade()`, contact and cast shadows |
| shadeTint | `#BDA3C2` | the lilac that `lit()` multiplies over a form for its core shadow |
| light | `#FFF6DC` | the light end of `shade()`, gloss, edge light. Never pure white |
| white | `#FFFFFF` | glints on eyes, glass and polished brass, and nothing else |
| blush | `#F58C8C` | hero cheeks, inner ears |
| ember | `#FF7A3C` | sparks, the boomberry fuse, a hurt Tinker's eye |
| spark | `#FFF1A8` | the hot centre of sparks and flashes |
| scrim | `#1F1626` | the dim behind panels, at 60 % alpha |

Colour rules:

- Take colours from the palette. For an in-between tone use `S.shade(c, amount)` (positive lightens towards `light`,
  negative darkens towards `shadow`) or `S.mix(a, b, k)`. Do not type a new hex into art code.
- Warm things are friends, metal things are foes: the heroes own the oranges, browns, plums and greens; the Tinkers own
  brass, copper and the cyan of the porthole. Do not put cyan on a hero or blush on a Tinker.
- Saturation is highest on the play field and falls with distance (`S.fade(theme, colour, depth)`).
- Honey is for reward only (stars, score, the main button). Berry is for danger only.

## 3. The four worlds

`S.world.meadow | pine | marsh | snow`. Each has `sky` (gradient stops `[offset, colour]` from the top of the screen to the
horizon), `sun {x, y, r, colour, glow}`, `haze`, `layers` (five colours, far to near), `cloud`, `cloudShade`, `ground
{top, topHi, topShade, soil, soilHi, soilShade}`, `rim`, `accent`, `accent2`, `ui`, and `water`, `waterHi` in the marsh.

| | Meadow | Pine Ridge | Marsh at Dusk | Snow Hollow |
|---|---|---|---|---|
| mood | bright late morning | cool afternoon, warm horizon | violet dusk, low orange sun | clear, cold, pink horizon |
| sky stops | 0 `#4FAEE8`, 0.55 `#9EDBF4`, 1 `#FFF3C9` | 0 `#2F7FBF`, 0.5 `#86C3E2`, 0.86 `#FFE7B8`, 1 `#FFD49A` | 0 `#231F4E`, 0.4 `#5B3878`, 0.72 `#C85C7C`, 0.9 `#F78F62`, 1 `#FFC878` | 0 `#5C9BD6`, 0.5 `#B5D8F2`, 0.86 `#FCEFEA`, 1 `#FFE3D6` |
| sun, glow | `#FFF8CF`, `#FFE48A` | `#FFF1C4`, `#FFD27A` | `#FFE7A8`, `#FF9A5C` | `#FFFFFF`, `#FFF0DC` |
| sun position x, y, r | 0.80, 0.24, 0.075 | 0.20, 0.34, 0.065 | 0.68, 0.86, 0.09 | 0.30, 0.28, 0.06 |
| haze | `#DDF1EE` | `#D9E6E4` | `#C77F8E` | `#EEF5FB` |
| layer 1 (farthest) | `#C4E3E2` | `#C2D8DD` | `#B4788F` | `#E4EEF8` |
| layer 2 | `#A2D4C0` | `#93B7C0` | `#8B5B88` | `#C6DAEE` |
| layer 3 | `#80C198` | `#5E9197` | `#62477C` | `#A3BFDF` |
| layer 4 | `#5FAB6E` | `#3A6F72` | `#43376B` | `#7D9DC8` |
| layer 5 (nearest) | `#43904E` | `#234F4E` | `#2A2853` | `#5A7BAB` |
| cloud, cloud shade | `#FFFFFF`, `#D3E9F6` | `#FFF9EC`, `#D7DCE6` | `#F2A08C`, `#8E5A8C` | `#FFFFFF`, `#D5E3F2` |
| ground top hi, top, top shade | `#B9EA73`, `#7FCB4B`, `#4C9A3B` | `#93C76C`, `#5E9F57`, `#3A6E44` | `#6FB58A`, `#3E7E66`, `#27564F` | `#FFFFFF`, `#F5FAFF`, `#BCD3EA` |
| soil hi, soil, soil shade | `#C98D58`, `#A66C3F`, `#744627` | `#A87A52`, `#84593A`, `#5A3A26` | `#6C5878`, `#4B3B55`, `#30263D` | `#A9B8D4`, `#8494B6`, `#5C6C92` |
| rim light | `#FFF2B0` | `#FFE2A0` | `#FF9E6A` | `#FFFFFF` |
| accents | `#FF7FA0`, `#FFD84A` | `#E86A3C`, `#F4D35E` | `#7EF0D0`, `#FFD86A` | `#E2475C`, `#8FD3F4` |
| map colour (`ui`) | `#5FB04A` | `#2F7F7A` | `#7A4B8E` | `#5E97D0` |
| water | | | `#5D4F92`, light on it `#F7A37A` | |

Background rules (the environment artist's five layers, `layers[0]` farthest):

- Each layer is ONE colour, its silhouette and its trees together, with no outline. The modelling allowed is the
  atmospheric fade (a vertical gradient from the layer colour at its crest to `S.mix(layer, haze, 0.4)` at its foot,
  so mist pools in the valleys; the nearest layer fades only 0.12) and, on the far and middle layers only, ONE second
  tone of the same hue no more than a step away in value: the lit plane of a snow peak, the sunny side of a ridge, a
  field stripe, a roof. The second tone is a soft-cornered shape inside the silhouette; it never draws an edge
  line round the silhouette, and it is not used on the nearest layer.
- The nearest layer stands right behind the sling and the towers, so it must never be the darkest or the most
  saturated shape on the screen. In the marsh it is lifted 28 % towards the haze and carries no rim light.
- A landmark (the meadow's windmill, the marsh's great willow) is anchored: when the camera shows a whole level it
  stands in the gap between the sling and the build zone (left of x = 8 m), never behind the sapling's fork or the
  structure. There is one great willow in view at most.
- Shape per world: meadow has rolling hills with round tree crowns; pine ridge has saw-tooth conifers on long slopes; the
  marsh is nearly flat, with domed willows, a band of still water and tall reeds; snow hollow has angular far peaks and
  soft near drifts with pointed firs.
- Parallax factors, far to near: 0.05, 0.12, 0.22, 0.36, 0.55 of the camera's movement. Clouds 0.03. The sun does not move.
- Nothing in the background may use the play-field palette at full strength, carry an ink line or a pale halo line,
  or have a hard right angle: those things mean "you can hit this". Built things in the distance (mill sails, roofs,
  huts) have their corners rounded.
- The sun gets one `S.glow()` about four sun-radii wide. Clouds are two tones (`cloudShade` below, `cloud` above), flat
  bottomed, no outline.
- The ground is play field: `ground.top` band about 9 art px deep with a 2.5 px `topHi` strip on its upper edge and a
  `topShade` strip under it, `soil` to `soilShade` gradient below, grain at 0.14, and a 3 px ink line along the top.
  Foreground tufts are outlined.

## 4. Line

All weights are in art pixels (64 px = 1 m) and scale with the camera. `S.outline(g, w, colour, path)` sets round joins and
caps.

| Weight | `S.line` | Where |
|---|---|---|
| 4.5 | `bold` | the boss's silhouette; interface icons |
| 3 | `w` | the silhouette of every hero, Tinker, block, prop, the sling and the ground |
| 2 | `thin` | lines inside a form (seams, mouths, creases, plate edges), in `S.inkFor(fill)` |
| 1.25 | `hair` | wood grain, cracks, whiskers, hatching |

- Silhouette lines are `pal.ink`. Interior lines are `S.inkFor(fill)`, the fill pushed towards ink, so they sit back.
- Fill first, shade next, outline last. One line per edge: where two outlined parts overlap, the part in front keeps its
  line and the one behind is simply covered.
- Outlines are DROPPED on: all five background layers, clouds, sun and glows, every shadow, every highlight and gloss,
  rim light, dust, smoke, sparks, trails, score pop-ups' drop edge, and water. Small debris (under 8 px) keeps a 2 px line.
- Parts thinner than 6 px (antennae, whiskers, twigs, splinters) are drawn as a stroke in ink with a thinner stroke of the
  fill colour on top (for example 6 px ink then 2.4 px colour), not as an outlined shape.
- Line weight is never animated and never varies along a stroke.

## 5. Light

The light is up and to the left in every world: `S.light = {x: -0.6, y: -0.8}` (the unit vector from an object towards the
light, in art space with y down). An object that rotates keeps the light where it is: after the engine has rotated the
context, undo the rotation for the shading, or draw shading symmetric enough to survive (blocks may ignore this; heroes and
Tinkers may not).

The recipe, in this order. `S.lit(g, path, colour, options)` does steps 1 to 4 and 6 in one call on any `Path2D`:

0. **Contact shadow**, before the object: `S.softShadow(g, x, y, rx, ry, alpha)` on the ground under it. `rx` about 0.95
   of the half-width, `ry` about a fifth of `rx`, alpha 0.28. As the object rises, shrink it and fade it; gone above 2.5 m.
1. **Base**: the family's base colour as a gentle gradient across the form, `shade(c, 0.14)` at the top left to
   `shade(c, -0.08)` at the bottom right. Then any markings (belly patch, stripes, plates, grain) through
   `options.paint`, so they receive the same shading.
2. **Core shadow**: one hard-edged crescent on the bottom right, as thick as 0.26 of the form's radius (0.20 on boxes),
   in `pal.shadeTint` with `multiply` blending. Never a soft airbrushed gradient.
3. **Bounce light**: a thin band, 0.07 of the radius, along the very bottom-right edge inside the core shadow, `pal.light`
   at 22 %. On heroes and Tinkers add the **rim light** on top of it: `S.rim(g, path, S.world[theme].rim)`, 2.5 px,
   70 %, in the world's rim colour. Blocks have no rim light.
4. **Edge light**: a thin crescent, 0.07 of the radius, along the top-left edge, `pal.light` at 50 %.
5. **Gloss**: `S.gloss()`, a clean cream bean on the top-left shoulder at about (-0.42 r, -0.48 r), 0.26 r by 0.13 r,
   turned -0.7 rad. Strength by material: glass and eyes 0.9, brass 0.75, heroes' fur 0.35, stone 0.2, wood none. On
   metal the gloss is a hard slanted streak (a clipped parallelogram), not a bean. `S.glint()` adds the white dot pair on
   eyes and glass only.
6. **Ink line**, last.

`S.crescent(g, path, dx, dy, colour, alpha, blend)` is the tool underneath: it paints the sliver of a shape that hugs its
edge on the side (dx, dy). Use it for any extra cel shadow (a brow over an eye, a cap over a nut).

Cast shadows from one object onto another are not drawn, except a part onto its own body (the ring of the porthole into
the glass, a hat onto a head): a crescent in `pal.shadow` at 35 %.

`S.ball()` and `S.box()` are the reference sphere and box. If your drawing does not sit comfortably beside them on
`dev/style.html`, it is off-model.

## 6. Shape language

**Heroes: soft, round, warm.**

- Built from `S.smooth()` and `S.blob()`: no straight edge, no corner sharper than a 6 px radius (quills and claws are the
  exception and are still slightly rounded at the tip).
- Bottom-heavy, like a filled bean bag: the widest point is just below the centre. The body fills the collision circle;
  ears, quills, tails and antennae overhang by up to 25 %.
- A hero is a ball with a face, because it flies curled up. Limbs are stubs that tuck in; the differences between heroes
  are carried by ears, tail, markings and colour, and must survive at r = 16 px.
- Eyes are glossy ink beads (ovals about 0.125 r by 0.165 r, set 0.33 r either side of the centre, slightly above it)
  with a two-dot white glint at the top left. No white sclera at rest; show it only for the 'hit' and 'aim' faces. Brows
  are short ink strokes and do most of the acting.
- Pale belly or muzzle patch in `cream`, cheeks in `blush` at 60 %. Nose small and dark. Mouth a 2 px line.
- Asymmetry is welcome: a bent ear, a tuft, a tooth.

**Tinkers: brass, riveted, angular.**

- Built from `S.roundPoly()`: flat faces and chamfered corners, corner radius 3 to 6 px. Wider at the bottom than the top
  or the reverse, never a plain square.
- Exactly ONE round thing: the porthole eye. A copper ring (`S.ball` in `copper`), `porthole` glass with a radial
  gradient from `portholeHi` (centre, pushed up-left) to `portholeShade` (edge), an ink pupil that slides to look, a gloss
  and a glint. The eye is about 0.43 r in radius and sits above the centre.
- Rivets (`S.rivet()`) in even rows along seams and around the porthole ring; never scattered.
- A grille for a mouth, a wind-up key, a kinked antenna, squat iron feet. One cool accent per Tinker (a verdigris belt
  or cap) against the warm metal.
- The plain Tinker must read as a riveted lantern at 25 px, never as a yellow ball with an eye: a tall pointed COPPER
  cap with a verdigris eave (the cap is as tall as half the body), a deepened brass body, a dark skirt under a copper
  belt, and a big copper key standing well clear of the casing.
- Kinds differ by silhouette: plain (lantern), helmet (a verdigris dome plate bolted on top, flat-faceted, not round),
  big (wide and squat, two keys), boss (tall, a crown of pipes, 4.5 px outline).
- Damage shows as dents (a flat dark facet), a cracked porthole and a drooping antenna, not as bruises.

**Silhouette test.** Filled with ink, a hero reads as a pebble with ears and a Tinker as a lantern with a key. Check
every new character this way before colouring it.

## 7. Materials

`S.mat.wood | stone | glass` holds `base, shade, hi, gloss, corner, crack, chip, detail` (and `alpha` for glass). Damage
stage comes from `S.dmgStage(dmg)`: 0 sound (dmg below 0.2), 1 scuffed (from 0.2), 2 cracked (from 0.45), 3 failing (from
0.7). Stages are cumulative: each keeps the marks of the one before, and the marks are placed from the block's `seed`
with `S.rand(seed)`, so they never move or flicker.

A crack is two lines: the dark `crack` colour, and beside it, 1.2 px down and right, a paler `chip` line (the lit lower
lip of the break). In glass, cracks are white with a `glassShade` line beside them.

| | Wood | Stone | Glass |
|---|---|---|---|
| finish | matt, warm | cool, faint gloss (0.2) | 72 % opaque, strong gloss (0.9); in Snow Hollow the pane is 30 % nearer `glassShade`, because sky and peaks there are as pale as glass |
| corner radius | 4 | 7 | 3 |
| surface | 3 or 4 long wavy grain lines in hair line (`detail` `#A9703A`), at most one knot, a paler end-grain strip | about 16 dark flecks and 8 light ones (`S.speckle`) | two slanted sheen bars in `glassHi` at 55 %, one wide and one narrow |
| crack, chip colours | `#5E3518`, `#F7D9A8` | `#444B5A`, `#DDE3E8` | `#F4FDFF`, `#FFFFFF` |
| how it breaks | ALONG the grain | in FORKS | in STARS |
| stage 1 scuffed | two short splits running in from the ends | two chipped corners (pale facets) | one small star of five short rays |
| stage 2 cracked | a split right across, with one branch to an edge | a forked crack from the top edge to the bottom | rays reach the edges; one ring joins them |
| stage 3 failing | more splits, a bite missing from a corner with two splinters standing out, 10 % darker | a web of cracks, a chunk missing from a corner | a full web of three rings, the pane frosted 28 % white, a corner gone |
| debris | splinters (long, thin) | chips (blunt, five-sided) | shards (thin triangles, bright) |

- A ball of a material follows the same rules with `S.ball()` shading; a wedge uses `S.roundPoly()`.
- Props: the crate is wood with iron corner plates and rivets; the boomberry barrel is wood staves with iron hoops, a
  berry-coloured band and a fuse that glows `ember`; the spring is iron coils on a copper plate.
- Blocks carry no rim light and no face. Only characters have eyes.

## 8. Motion

- **Squash and stretch, keeping area.** `S.squash(g, k, footY)`: k above 1 is tall and thin, below 1 is short and wide.
  `S.stretchAlong(g, vx, vy, amount)` stretches along a direction. Limits for heroes: stretch up to 22 % in flight
  (`S.flightStretch(speed)`), squash up to 30 % on impact. Tinkers are metal: at most 6 %; they rattle instead.
- **Anticipation.** Before any quick move, a short move the other way: a hero sinks back into the pouch as the sling is
  drawn (squash up to 26 % at full pull, eyes narrowing); a button dips before it springs; a Tinker leans away before it
  topples. 80 to 150 ms, `S.ease.inBack`.
- **Overshoot and settle.** Nothing stops dead. Arrivals use `S.ease.outBack`; pops (stars, scores) use
  `S.ease.outElastic`; after a landing or a hit, `1 - 0.3 * S.spring(age, 4.5, 7)` as the squash factor, settled in
  about 0.6 s.
- **Idle is alive.** Heroes breathe (3 % squash at 0.5 Hz, each with its own phase), blink every 3 to 5 s for 0.12 s, and
  follow the action with their eyes. Use `S.noise(t, seed)` for sway so loops never show.
- **Tinkers tick.** Their motion is stepped at 4 to 8 steps a second, with a tiny rattle after each step
  (`S.spring(age, 14, 18)`). The porthole pupil jumps between positions; it does not glide. This contrast with the
  heroes' smooth motion is part of the characterisation.
- **Timing.** Interface transitions 180 to 260 ms. Star ceremony: one star every 350 ms, each with an elastic pop. Score
  pop-ups rise 40 px in 700 ms and fade in the last 200 ms.
- **Effects** have no outlines, start fast and end slow (`S.ease.outCubic`), and shrink away to nothing; they do not
  simply fade.

## 9. Interface

The interface is DOM and CSS. `style.js` exports the palette and these tokens as CSS custom properties on `<html>` when it
loads (`S.cssVars()`): `--fw-ink`, `--fw-honey`, `--fw-honey-shade`, `--fw-honey-hi` and so on for every palette name
(camelCase becomes kebab-case), `--fw-font-display`, `--fw-font-ui`, `--fw-r-sm|md|lg|pill`, `--fw-t-title|h1|h2|button|
body|small`, `--fw-touch`, `--fw-btn-h`, `--fw-btn-depth`, `--fw-border`, `--fw-pad`, `--fw-world-<name>-ui`,
`--fw-world-<name>-sky` (a ready CSS gradient). The classes `.fw-btn`, `.fw-panel`, `.fw-ribbon`, `.fw-pill`, `.fw-level`
and `.fw-toggle` in `dev/style.html` are the reference implementation; copy them.

| Token | Value |
|---|---|
| border of every button and panel | 3 px `ink` |
| corner radii | 10 (small chips), 16 (buttons, level tiles), 24 (panels, the big button), 999 (pills, round buttons) |
| button height | 52 px; the big "Play" button 64 px; round icon buttons 52 px |
| smallest tap target | 48 px, with at least 8 px between targets |
| button lip | 5 px of the family's shade below the face; pressing moves the face down 5 px onto it |
| padding | 16 px inside panels; 22 px left and right inside buttons |

Type. Display stack (`S.font.display`, weight 800, 900 for the title): rounded system faces first. Body stack
(`S.font.ui`): the system face. No web fonts.

| Use | Size px | Weight | Face |
|---|---|---|---|
| game title | 44 (scale up to fit) | 900 | display, honey fill, ink stroke, ink drop |
| screen heading | 30 | 800 | display |
| panel title, ribbon | 22 | 800 | display |
| button label, HUD numbers | 20 (big button 26) | 800 | display |
| body, hints | 16 | 400 | ui |
| small print | 13 | 400 | ui |

- **Buttons** are slabs: a top-to-bottom gradient from the family highlight to its base, an inner light line on top, the
  3 px ink border, the shade lip, and a soft violet shadow below. Colours by meaning: honey = the main action on a screen
  (one per screen), leaf = go on (next, resume), cream = neutral (levels, settings, back, and every small round icon
  button, including the round restart on the HUD and on the win panel), berry = an action that throws progress
  away (Restart on the pause panel). On the lose panel nothing is left to lose, so "Try again" is that screen's main
  action and is honey. Disabled: greyed cream, `inkSoft` text. Labels are ink on honey, leaf and cream; cream-white
  on berry.
- **Icons** are drawn at 24 px with 3.2 px round strokes in the label colour, solid where possible.
- **Panels** are `cream` with a `creamHi` inner bevel, the ink border, a `bark` lip 6 px deep, and a wide soft shadow.
  The title sits on a bark ribbon that overlaps the top edge. Panels open with a scale from 0.8 using `outBack` (220 ms)
  over the 60 % scrim.
- **Stars** are `S.star()` shapes: earned = honey, lit with the recipe, with a honey-shade lip; missing = a sunk
  `creamShade` shape with a shadow on its top-left inside edge and an `inkSoft` outline.
- **Scale.** On a screen whose short side is 600 px or more the whole interface is drawn `clamp(short / 520, 1, 1.5)`
  times larger (ui.js scales `#fw-ui`); sizes in this section are before that scaling. The pager dots of the level map
  sit on an ink pill like the HUD's. Map tiles keep 16 px above the ground line and clear of the arrows.
- **HUD** elements float on translucent ink pills (`rgba(46,34,48,0.78)`, ink border, cream text) so they read on all
  four skies. Numbers use tabular figures. The HUD keeps clear of the notch (`env(safe-area-inset-*)`).
- **Level tiles** are 64 px squares in the world's `ui` colour with the number in cream-white and three small stars along
  the bottom; the next unplayed level has a 4 px honey ring; locked tiles are grey with a padlock.
- Canvas lettering (score pop-ups, banners) uses `S.text()`: fat ink stroke, an ink drop edge below, cream or honey fill.

## 10. Do and don't

Do:

- use `S.lit()`, `S.ball()`, `S.box()`, `S.softShadow()` and `S.outline()` for all shading and line, so one change in
  `style.js` moves everybody;
- draw fill, then markings, then shading, then gloss, then the ink line;
- shade with hard-edged shapes and tint shadows violet, lights cream;
- seed anything random with `S.rand(seed)` or `S.hash()` so it is identical every frame;
- check every drawing at 0.4x and at 2.5x, in all four worlds, beside the reference ball and box;
- cache anything that costs more than a few fills: `S.lit()` clips three or four times, so draw blocks and characters to
  an offscreen sprite at the scale read from `g.getTransform()` and blit that;
- keep the play field readable first: if a pretty detail makes it harder to see what can be hit, remove it.

Don't:

- use pure black, pure grey, or pure white (white is for glints only);
- outline a shadow, a highlight, a glow, or anything in the background;
- use soft airbrush gradients for form shading, drop-shadow blur filters, or `shadowBlur` (it is slow on phones);
- put a face on a block, or a second round shape on a Tinker;
- give a hero a straight edge or a Tinker a soft blob outline;
- vary line weight along a stroke, or use line weights other than 4.5, 3, 2 and 1.25;
- let anything random change from frame to frame (no boiling lines, no flickering cracks);
- introduce a colour that is not in the palette, or a font that is not in the two stacks;
- imitate any existing game's characters, blocks, backgrounds, interface or sounds.

## 11. Helper index (`FW.style`)

Full comments are in `js/style.js`. `p` means a context or a `Path2D`; path helpers only add a closed subpath.

| Group | Helpers |
|---|---|
| data | `pal`, `fam`, `line`, `light`, `font`, `ui`, `world`, `mat` |
| colour | `shade(c, amount)`, `mix(a, b, k)`, `alpha(c, a)`, `inkFor(c)`, `luma(c)`, `fade(theme, c, depth)`, `rgb(c)` |
| numbers | `rand(seed)` → generator, `hash(a, b)`, `noise(x, seed)`, `clamp`, `lerp` |
| motion | `ease.{inQuad, outQuad, inOut, outCubic, inBack, outBack, outElastic, outBounce}`, `spring(age, freq, damp)`, `squash(g, k, footY)`, `stretchAlong(g, vx, vy, amount)`, `flightStretch(speed)` |
| paths | `path(fn)` → Path2D, `circle`, `ellipse`, `roundRect(p, x, y, w, h, r)`, `roundPoly(p, pts, r)`, `smooth(p, pts, closed, tension)`, `blob(p, cx, cy, rx, ry, o)`, `star(p, cx, cy, R, o)`, `gear(p, cx, cy, R, teeth, depth, rot)` |
| paint | `grad(g, x0, y0, x1, y1, stops)`, `rgrad(g, x, y, r0, r1, stops, fx, fy)`, `skyGrad(g, theme, yTop, yHorizon)`, `outline(g, w, colour, path)`, `softShadow(g, x, y, rx, ry, alpha)`, `crescent(g, path, dx, dy, colour, alpha, blend)`, `lit(g, path, colour, o)`, `gloss(g, x, y, rx, ry, rot, alpha)`, `glint(g, x, y, r, alpha)`, `rim(g, path, colour, w, alpha)`, `glow(g, x, y, r, colour, alpha)`, `grain(g, path, alpha, scale, box)`, `speckle(g, path, n, seed, colour, o)` |
| forms | `ball(g, x, y, r, colour, o)`, `box(g, x, y, w, h, rad, colour, o)`, `rivet(g, x, y, r, colour)`, `text(g, str, x, y, o)` |
| materials, CSS | `dmgStage(dmg)`, `cssVars(el)` |
