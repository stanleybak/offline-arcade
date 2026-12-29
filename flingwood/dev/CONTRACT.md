# Flingwood: build contract

Flingwood is an ORIGINAL slingshot-and-topple game. Woodland animals curl into balls and are flung from a bent sapling at the
contraptions of the Tinkers, small brass clockwork robots that have fenced off the forest. It must not resemble any existing
game's characters, art, levels, names, music or screens. No round angry birds, no green pigs, no look-alikes of anything. Invent.

Plain JavaScript, classic scripts, canvas 2D, no build step, no network, no libraries except `vendor/planck.min.js` (global
`planck`, v1.5.1). It runs offline on phones and tablets (touch), portrait and landscape; landscape is the main orientation.

## Files and owners (edit ONLY your own files; never commit or push)

| File | Owner | Contents |
|---|---|---|
| `dev/STYLE.md`, `js/style.js`, `dev/style.html` | art director | the look: palette, line, light, helpers |
| `js/art_chars.js`, `dev/chars.html` | character artist | `FW.chars` |
| `js/art_world.js`, `dev/world.html` | environment artist | `FW.world` |
| `js/fx.js`, `dev/fx.html` | effects and sound | `FW.fx`, `FW.audio` |
| `js/data.js`, `js/engine.js`, `index.html` | engine | `FW.data`, `FW.game`, `FW.test` |
| `js/ui.js`, `css/ui.css` | interface designer | `FW.ui`: every screen and the HUD |
| `js/levels_a.js`, `js/levels_b.js` | level designers | `FW.levels` entries |

Script order in `index.html`: planck, style, data, art_chars, art_world, fx, levels_a, levels_b, engine, ui.
Everything hangs off one global: `window.FW = window.FW || {}` at the top of every file. Wrap each file in an IIFE.
Each part must tolerate the others being absent (check `FW.chars && ...`) so it can be developed and tested alone.

## Units

- Physics: metres, y up, ground at y = 0, sling fork at x = 0. A hedgehog is 0.42 m in radius. Gravity 10 m/s².
- Art: every draw function receives a 2D context already translated to the object's centre and rotated, with **y down** and
  scaled so that **64 px = 1 m** ("art pixels"). Draw around (0,0). The engine handles camera zoom and device pixel ratio.
  Art must stay crisp when the context is scaled between 0.4x and 2.5x: draw vector shapes each frame, or cache to an
  offscreen canvas at the scale you measure from `g.getTransform()`. Budget: the whole frame must hold 60 fps on a mid phone
  with 60 blocks, 8 characters and effects, so cache anything expensive.
- Time `t` is seconds since page load. Light comes from the top left everywhere.

## FW.style (art director)

`FW.style = { pal:{...named colours}, line:{w, colour}, light:{x,y}, world:{meadow:{...},pine:{...},marsh:{...},snow:{...}},
  shade(hex, amount), mix(a,b,k), outline(g, w), softShadow(g, x, y, rx, ry, alpha), grad(g, x0,y0,x1,y1, stops) ,
  font:{display, ui} }` plus anything else useful. `dev/STYLE.md` explains the rules in words. Fonts must be system font stacks.

## FW.chars (character artist)

```
FW.chars.draw(g, kind, s)
  kind: 'hedgehog' | 'squirrel' | 'mole' | 'badger' | 'frog' | 'firefly' | 'acorn'   (acorn = the squirrel's scattered shot)
  s: { r,            // body radius in art pixels
       t,            // seconds
       state,        // 'idle' | 'aim' | 'fly' | 'ability' | 'hit' | 'spent' | 'cheer'
       look:{x,y},   // unit vector (art space) the eyes should look along
       vx, vy,       // velocity in m/s (art axes, y down) for stretch along the flight direction
       pull }        // 0..1 how far the sling is drawn back, for the 'aim' face
FW.chars.drawTinker(g, kind, s)
  kind: 'tinker' | 'helmet' | 'big' | 'boss'
  s: { r, t, hp /*1 → 0*/, state /*'idle'|'scared'|'hurt'|'laugh'|'gone'*/, look:{x,y} }
FW.chars.portrait(g, kind, size)   // any hero or tinker kind, centred at (0,0), for the interface
```
The collision shape of every hero and Tinker is a circle of radius r; the picture should fill that circle and may overhang it
by ears, quills, tails and antennae up to about 25 %. Heroes: hedgehog (all-rounder), squirrel (scatters three acorns),
mole (drills), badger (heavy drop), frog (extra bounce), firefly (flash burst).

## FW.world (environment artist)

```
FW.world.drawBackground(g, theme, v)   // SCREEN space. theme: 'meadow'|'pine'|'marsh'|'snow'
  v: { w, h,          // canvas size in CSS px
       camX, camY,    // camera centre in metres
       zoom,          // CSS px per metre
       groundY,       // screen y (px) of the ground line y = 0
       t }
  Draw sky and at least four parallax layers behind the play field. Nothing in it may be mistaken for something to hit.
FW.world.drawGround(g, theme, v)       // SCREEN space: the ground from groundY down, plus foreground tufts; scrolls 1:1 with camX
FW.world.drawBlock(g, mat, shape, w, h, dmg, seed)
  mat: 'wood'|'stone'|'glass'   shape: 'box'|'ball'|'tri'   w,h: size in art px (ball: w = h = diameter; tri: right-angle
  wedge with the right angle at bottom left)   dmg: 0..1 (draw three visibly different crack stages)   seed: integer
FW.world.drawProp(g, kind, s)          // 'crate' | 'barrel' (boomberry barrel, explodes) | 'spring' ; s: {w, h, t, dmg, lit}
FW.world.drawSling(g, layer, s)        // the bent-sapling sling. Origin at the base of the sapling on the ground, y down.
  layer: 'back' | 'front' (the hero is drawn between them)
  s: { px, py,       // pouch position in art px relative to the origin (rest position is given by FW.data.sling.rest)
       loaded, t }
FW.world.debris(mat)                   // → { colours:[...], shape:'splinter'|'chip'|'shard' } for the effects system
```

## FW.fx and FW.audio (effects and sound)

```
FW.fx.emit(kind, x, y, o)   // WORLD metres, y up. kinds: 'dust','puff','break'(o.mat, o.size),'trail'(o.kind hero),'boom',
                            // 'flash','feathers'? no: 'sparks','gears'(a Tinker comes apart),'stars','score'(o.text, o.colour),'confetti'
FW.fx.update(dt)
FW.fx.draw(g, layer, v)     // layer 'back' (behind blocks) | 'front' ; g is in WORLD art space (64 px = 1 m, y down, origin at
                            // sling base), v as above
FW.fx.shake                 // number the engine adds to the camera, decays by itself
FW.audio.play(name, o)      // 'stretch'(o.amount 0..1),'launch','thud'(o.mat,o.force),'break'(o.mat),'boom','tinkerOuch',
                            // 'tinkerGone','ability'(o.kind),'star','win','lose','tap'
FW.audio.music(theme | null)  // a short original looping tune per theme, synthesised with WebAudio; null stops it
FW.audio.setMuted(sound, music) ; FW.audio.unlock()   // unlock is called on the first user gesture
```
All sound is synthesised in code. No audio files. Every tune must be newly composed.

## FW.data, FW.game, FW.test (engine)

```
FW.data.heroes[kind] = { r, density, name, hint }     FW.data.tinkers[kind] = { r, hp, score }
FW.data.mats[mat] = { density, friction, restitution, hp, score }     FW.data.sling = { rest:{x,y}, maxPull, power }
FW.levels = [ { id, world, name, shots:[hero kinds], stars:[s1,s2,s3], hint?,
               objs:[ {t:'box'|'ball'|'tri', m:mat, x, y, w, h, a?} , {t:'tinker', k, x, y} , {t:'crate'|'barrel'|'spring', x, y, a?} ] } ]
   x, y = centre in metres (y up, resting on the ground means y = h/2); a = angle in degrees; ball uses w as its diameter.
FW.game.start(levelIndex) ; .restart() ; .pause(bool) ; .state  // 'menu'|'aim'|'flying'|'settling'|'won'|'lost'|'paused'
FW.game.info()   // { level, score, shotsLeft:[kinds], tinkersLeft, stars }
FW.game.on(event, fn)  // 'start','launch','score','win'({score,stars,best}),'lose','state'
FW.game.progress       // { [levelId]: {stars, best} } saved in localStorage key 'flingwood.v1'
FW.test.run(level, plan) → { won, score, tinkersLeft, steps }
   Runs a level with no drawing, as fast as possible. plan = [ {angle /*deg above horizontal*/, power /*0..1*/, tap /*seconds
   after launch to trigger the ability, or null*/} ... ] one entry per shot. Level designers use it to prove levels beatable.
FW.test.search(level, tries) → best plan found by random search, with its result
```
The engine draws, in order: background, ground, sling back, fx back, blocks and props, Tinkers, heroes, sling front, fx front,
then calls `FW.ui.drawHud(g, v)` if present. If an art part is missing it draws plain placeholder shapes.

## FW.ui (interface designer)

All DOM screens: title, level map (four worlds, 6 levels each, stars shown, next level unlocked by finishing the previous),
pause, win (animated star ceremony, score, best, next), lose (retry), settings (sound, music, full screen), "back to Offline
Arcade" link (`../`). In-game HUD: remaining heroes queue, score, pause, restart. Uses `FW.game` and listens to its events.
Sizes its layout from `visualViewport` like the other arcade games (see `../appletown/js/game.js` `setVh`).

## Testing

A server is already running at http://127.0.0.1:8769 serving the repo root (do not start another). Run a page headlessly with
`WS=915,412 ~/.venv/bin/python3 /home/stan/repositories/offline-arcade/tests/drive.py OUT.png URL SECONDS "JS at end" "JS at start"`
It prints console errors as CONSOLE lines (ignore AudioContext, vibrate and "Banner not shown" notices), prints the value of
the end expression, and saves a screenshot that you MUST look at with the Read tool. `WS` is the true viewport size. Keep each
run under 20 seconds, never leave Chrome running, use `~/.venv/bin/python3` for Python, and keep scratch files in
`/tmp/claude-1000/s/591269851923/scratchpad/fw/<your-role>/`, not in the repo.
