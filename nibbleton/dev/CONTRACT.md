# Nibbleton: build contract

Nibbleton is an ORIGINAL game in the "hungry hole" genre: you steer a hole around a town, things smaller than the
hole fall in, and the hole grows. Everything about it is its own: the name, the town, the mascot, the objects, the
levels, the look, the sounds and the music. Do not copy any existing game's name, characters, art, levels, skins,
screens, sounds or music, and do not imitate a specific game's look.

No ads, no purchases, no premium currency, no online features. Works offline. Phone, tablet and desktop.

## The idea
- Place: the toy-like seaside town of Nibbleton, warm and pastel, soft daylight, rounded shapes.
- You: "the Nibble", a round burrow in the ground with a raised, soft, coloured rim (the player's is teal with a cream
  inner lip). Its mascot is Nib, a small round mole with a miner's lamp, who appears in the interface (title, level
  cards, results), not in the 3D scene.
- Rivals: other Nibbles with their own rim colours and names shown on a tag (Pip, Dot, Rolo, Mabel, Fig, Otis). They are
  plainly computer-run ("CPU" on the tag) and can be switched off for a calm solo mode.
- A round: 90 to 150 seconds. Swallow things to grow. A level has a goal (reach a size; swallow N of a thing; clear a
  district; out-eat the rivals) and three stars. Swallowing a clock (a small street clock, later the clock tower) adds
  seconds: time is earned by play, never sold.
- End of round: everything swallowed pours out into a pile and is counted by kind, then stars.
- Feel: things tip over the rim and slide in; tall things topple toward the hole; a thing slightly too big wobbles on
  the rim and shows it cannot fit yet. Two equal Nibbles bump apart. A bigger Nibble can swallow a smaller rival, who
  reappears elsewhere, smaller, after a few seconds (the player likewise loses some size, not the round).
- Districts (unlocked in order, 5 levels each, 25 levels): Market Square, Orchard Lane, The Harbour, The Fairground,
  Hilltop.

## Sizes
World units are metres. The Nibble starts at radius 0.6 m and can pass 12 m. An object can be swallowed when its
`fit` (the radius of its footprint circle, in models.json) is below 0.92 x the hole radius.
Tiers by fit: T0 under 0.5 m (apple crate, cone, flower pot, duck, mailbox, hydrant, pumpkin), T1 0.5 to 1 (bench,
bicycle, barrel, hand cart, signpost, bush, street clock), T2 1 to 2 (tree, small car, market stall, lamp post, rowing
boat, shed), T3 2 to 4 (van, kiosk, fountain, cottage, fishing boat, carousel horse ring), T4 4 to 10 (town house,
windmill, clock tower, ferris wheel, lighthouse, ship).

## Files and owners
- `nibbleton/index.html`, `nibbleton/css/*`, `nibbleton/js/main.js`, `game.js`, `world.js`, `levels.js`, `ui.js`,
  `nibbleton/dev/*.html`: ENGINE agent.
- `nibbleton/blender/*.py`, `nibbleton/models/*.glb`, `nibbleton/models/models.json`: MODEL agent.
- `nibbleton/js/audio.js`: AUDIO agent.
- `nibbleton/vendor/*` (three.js r170 as an ES module, GLTFLoader, BufferGeometryUtils; MIT): nobody edits.
Edit only your own files. If another owner's file must change, say so in your report.

## Interfaces
- Scripts are ES modules. `import * as THREE from '../vendor/three.module.js'`.
- `models/models.json`: `{ "version": 1, "models": { "<name>": { "file": "<name>.glb", "tier": 0..4, "fit": metres,
  "size": [x, y, z] metres, "kind": "<plural label for the end count, e.g. Benches>", "districts": ["market", ...],
  "clock": seconds or absent } } }`. In each GLB the origin is on the ground at the centre of the footprint, +Y up,
  1 unit = 1 m, the front faces +Z. Flat-shaded or smooth low-poly meshes with vertex colours or plain material
  colours (no textures), one mesh per model where possible (so it can be instanced), under 1,500 triangles for T0-T2
  and 4,000 for T3-T4. All GLBs together under 3 MB.
- The engine must run with NO models present: for a name missing from models.json or a GLB that fails to load it draws
  a rounded coloured box of the listed (or a default) size. So the engine and the models can be built at the same time.
- `js/audio.js` exports `audio`: `{ unlock(), setMuted(bool), muted, sfx(name, opts), music(district|null),
  tick(dt) }`. sfx names: `swallow` (opts.size 0..1 picks the pitch, opts.combo raises it), `grow`, `bump`, `wobble`,
  `eaten` (you were swallowed), `clock`, `star`, `win`, `lose`, `count` (one item landing on the end pile), `ui`.
  Everything is synthesised with WebAudio: no audio files. The engine must also run if audio.js fails to load.
- Save key `nibbleton.v1` in localStorage, read defensively (a damaged save must not stop the game).
- Test hook `window.__n`: `{ state(), start(levelIndex), setRadius(r), warp(x, z), skip(seconds), end(), perf() }`,
  and URL `?level=N` starts level N at once.

## Arcade conventions (copy the working code from `../pantrypour/index.html` or `../flingwood/index.html`)
- Height from the visible area (`setVh` sets `--vh`; body `position:fixed; height:var(--vh,100dvh)`), re-measured on
  resize, rotation, pageshow and full-screen change.
- A full-screen button (hidden where the browser has none), a sound button, and a "← Offline Arcade" link (`../`) on
  the title screen. Registers `../sw.js`.
- Drag anywhere to steer (the Nibble moves toward the finger at a capped speed; no on-screen stick needed), arrow keys
  and WASD on desktop. Portrait and landscape. Safe-area insets.
- 60 frames a second on a mid-range phone is the target: instanced meshes, one directional light with a single small
  shadow map or blob shadows, no post-processing that needs it, device pixel ratio capped at 2.

## Working rules
- A preview server already runs: http://127.0.0.1:8769/ serves the repo root. Do not start another.
- Screenshots: `WS=412,915 ~/.venv/bin/python3 tests/drive.py OUT.png URL SECONDS "JS at end" "JS at start"` from the
  repo root (headless Chrome; exits by itself). Keep screenshots and scratch files in your own folder under
  `/tmp/claude-1000/s/591269851923/scratchpad/`. At most 3 at once. Leave no process running.
- Blender 4.0.2: `env PATH=/usr/bin:/bin ~/.local/bin/memcap 8G blender -b -P script.py -- args`, one at a time
  (`flock /tmp/nibbleton-blender.lock`).
- Python: `~/.venv/bin/python3`. No git commits or pushes. No network installs or downloads.
