// Rumpus Run: the worlds, the 40 hand-written levels, the endless levels after them, the upgrades and the collection.
//
// A level is a line of text: things on the track, separated by ';', each "<metres from the start> <kind> <details>".
//   G a|b|c        a row with one thing per lane (two or three lanes). A lane holds a gate or a weapon canister.
//                  Gate steps:  +N  -N  xN (x1.5 works)  /N   change the head count
//                               +N%  -N%                      add or take a share of it
//                               =N                            set it to N (good for a small troop, bad for a big one)
//                               f+N  p+N  r+N                 fire rate +N%, pellet power +N%, range +N metres (minus works too)
//                               ?                             a mystery
//                  "a&b" is a two-step gate, done left to right (-10&x3).  "+N^k" starts at +N and grows by k per pellet hit.
//                  "F" is short for -25%&f+50.
//                  Canister: "W60:twin" has 60 hit points and holds the twin flick. Shoot it open, then run through its lane.
//                  "G~" the lanes swap places as the troop comes near, "G~~" twice. "G!" shows its labels only when close.
//   R n@x, ...     blocks of n rivals centred at x (-1 is the left edge, 1 the right). "nh" wear buckets (three hits each),
//                  "nb" are brutes (eight hits, each takes three Dabs), "n!" steer at the troop.
//   P x            a roller coming down the track at x.          B p    a swinging brush (p = where in its swing, 0 to 1).
//   H a:b          a gap in the floor from a to b.               C n@L  a cage of n strays on the left (or R) edge.
//   A              the golden Dab.
//   S R 80: ...    a side route on the right (or L), 80 m long; its own things follow as "<metres along it> <kind> <details>"
//                  separated by ','. Only good gates belong there.
// The numbers after the text are tuned by playing: hp (the boss), par (troop at the boss for the first star), stairs
// (steps to the chest), rm (all rival blocks are this many times bigger), and optionally tempo (how fast the boss
// attacks), sum (rivals it calls), bite (how hard its attacks hit) and hazK (how hard hazards hit).
//
// How the numbers get harder:
//   Studio     whole numbers only: +N against xN, then -N and /N, then gates that grow when shot.
//   Toy Shelf  percentages and x1.5 beside plain numbers (which is more depends on the count); first weapon canisters.
//   Kitchen    two-step gates (x2&-60), gates for fire rate, power and range, values close to each other.
//   Garden     =N gates (best when small), mysteries, rows where every lane loses, a few rows that show late.
//   Rooftops   all of it together, double swaps, second canisters of the same weapon for a higher tier.
import { HALF, ROUTE_X, ROUTE_HALF, mulberry, WEAPONS } from './game.js';

export const WORLDS = [
  { key: 'studio', name: 'The Studio', boss: 'gloop', bossName: 'Gloop', grandName: 'The Big Gloop', color: '#f6a54a', adds: 'Number gates, rollers, gates that grow' },
  { key: 'toyshelf', name: 'The Toy Shelf', boss: 'clatter', bossName: 'Clatterbot', grandName: 'Clatterbot Rex', color: '#6ea6f2', adds: 'Per cents, weapon canisters, swaps, bucket heads' },
  { key: 'kitchen', name: 'The Kitchen', boss: 'whistler', bossName: 'Whistler', grandName: 'Old Whistler', color: '#f2796e', adds: 'Two-step gates, fire and power gates, gaps' },
  { key: 'garden', name: 'The Garden', boss: 'prickle', bossName: 'Prickle', grandName: 'King Prickle', color: '#6cc46a', adds: 'Mysteries, set-to gates, side paths, brutes' },
  { key: 'rooftop', name: 'The Rooftops', boss: 'coo', bossName: 'Coo', grandName: 'Lord Coo', color: '#9a7fe0', adds: 'Double swaps, late labels, everything at once' },
];
export const PER_WORLD = 8, DESIGNED = 40;

const T = [
  // ---- The Studio
  ['First Dabs', '24 G +5|+10; 50 G +10|x2; 78 R 5@0; 104 C 4@R; 128 G x2|+10; 156 R 8@0.3; 182 G +20|+10', { hp: 120, par: 70, stairs: 100 }],
  ['Take Away', '22 G +10|-3; 48 G x2|/2; 74 R 8@-0.4; 98 G +15|x2; 122 C 5@L; 146 G -8|+20; 172 R 12@0; 198 G +25|-10; 222 C 4@R', { hp: 140, par: 90, stairs: 130 }],
  ['Three Doors', '22 G +8|+12|-4; 48 G x2|+10|/2; 76 R 10@0.5; 100 C 6@R; 124 G +30|x2|-10; 150 R 14@-0.3; 176 G /2|+15|+25; 204 R 10@0.6,10@-0.6; 230 G +25|+40|-15', { hp: 140, par: 120, stairs: 160 }],
  ['Roller Alley', '20 G +10|x2; 46 P -0.5; 64 P 0.5; 84 G +15|x2|-5; 110 R 14@0; 132 P 0; 152 C 6@L; 174 G +20|+30; 198 P -0.6; 204 P 0.6; 226 G +20|-10|+35; 250 R 20@0', { hp: 130, par: 80, stairs: 110 }],
  ['Pump It Up', '22 G +10|+5; 52 G +0^1|+12; 82 R 14@0; 108 G +5^1|x2; 136 C 6@R; 162 G -10|+0^2; 190 R 22@0.2; 216 G +20|+10^2|/2; 242 P 0; 262 G +30|+15', { hp: 150, par: 170, stairs: 220 }],
  ['Gold Fever', '20 G +12|x2; 46 G x2|-5|+10; 72 R 16@-0.4; 96 A; 150 G +0^2|+25|-12; 176 C 8@L; 200 R 26@0.3; 226 P 0.5; 246 G +40|+20; 272 C 6@R', { hp: 150, par: 120, stairs: 170 }],
  ['Crimson Parade', '20 G +15|x2; 44 R 12@0; 66 G x2|+20|/2; 90 R 16@-0.5,16@0.5; 116 C 8@R; 138 G +10^2|+30; 164 R 30@0; 190 G -15|+25|+30; 214 P -0.4; 232 R 20@0.5; 250 R 20@-0.5; 276 G +35|+50; 300 R 40@0', { hp: 170, par: 160, stairs: 210 }],
  ['The Big Gloop', '20 G +15|x2|+5; 46 G x2|-6|+0^2; 72 R 20@0.4; 94 P -0.5; 112 C 8@L; 136 G /2|+30|+40; 160 A; 214 R 28@-0.3; 238 G +10^2|+35; 262 P 0; 268 P 0.9; 290 C 8@R; 312 G +45|-20|+60; 338 R 36@0', { hp: 290, par: 210, stairs: 270, tempo: 1.15 }],
  // ---- The Toy Shelf
  ['Switcheroo', '22 G +15|x2; 50 G~ +50%|-8; 78 R 14@0; 104 G W15:twin|+30; 130 C 8@L; 156 G +25%|+20|-10; 184 G~ +40|-20; 210 R 26@0.3; 238 G~ +50|/2|+40%', { hp: 180, par: 140, stairs: 180 }],
  ['Swing Time', '22 G +15|x2; 48 B 0; 70 G +60%|+20|-5; 96 R 18@-0.4; 120 B 0.5; 142 C 8@R; 166 G~ W20:spray|+35; 192 B 0.25; 200 P 0.6; 224 G +40|+30%|/2; 250 R 30@0; 276 B 0.7; 296 G +45|+35%', { hp: 190, par: 140, stairs: 180 }],
  ['Bucket Heads', '22 G +15|x2; 48 G +50%|+25|-5; 74 R 6h@0; 100 G W15:twin|+0^2; 126 C 8@L; 150 R 8h@0.5,12@-0.5; 178 G~ x1.5|-25%; 204 B 0.3; 226 R 14h@0; 252 G +50|+40%|-20; 278 R 12h@-0.5,12h@0.5; 304 C 8@R', { hp: 120, par: 40, stairs: 60, rm: 3.25, bite: 1.6 }],
  ['Block Party', '20 G +20|x2|+5; 44 G~ +50%|-10; 70 P -0.5; 76 P 0.5; 98 R 24@0; 122 G +10^2|+40|/2; 148 B 0.1; 170 C 10@R; 194 G~ W30:spray|+45|-30%; 220 R 12h@0.3; 244 A; 300 G x1.5|+60; 326 R 34@-0.2; 350 G +70|+45%', { hp: 290, par: 210, stairs: 260 }],
  ['Tick Tock', '22 G +20|x2; 46 B 0; 58 B 0.5; 82 G +50%|+30|-10; 108 R 22@0.5; 130 G~ -30%|+40; 156 B 0.3; 168 P 0; 190 C 10@L; 214 G W25:twin|+45|-20; 240 R 16h@0; 266 B 0.8; 278 B 0.3; 302 G~ x1.5|-30|+70; 328 R 40@0.2', { hp: 150, par: 60, stairs: 80, rm: 3.5, bite: 1.6 }],
  ['Marble Run', '20 G +20|x2|-5; 44 P 0; 52 P -0.8; 60 P 0.8; 84 G~ +60%|+25; 110 R 28@0; 134 P -0.4; 140 P 0.4; 164 G W10:spray|/2|+50; 188 C 10@R; 212 B 0.4; 236 G~ +10^3|+45; 262 R 14h@-0.4,14h@0.4; 288 P 0; 294 P 0.7; 318 G x1.5|-30%|+80; 344 C 8@L; 366 R 46@0', { hp: 190, par: 110, stairs: 140, rm: 3.25, bite: 1.6 }],
  ['Shelf Life', '20 G +25|x2; 44 G~ +50%|-10|+15; 70 R 20@-0.5,10h@0.5; 96 B 0.2; 118 G -20%|+45|+0^3; 144 C 10@L; 168 A; 224 G~ W25:twin|+60; 250 R 22h@0; 276 B 0.6; 284 P 0.5; 308 G +70|+40%|/2; 334 R 34@0.4,34@-0.4; 362 G~ +60|x1.5; 388 C 10@R', { hp: 200, par: 120, stairs: 160, rm: 2.5 }],
  ['Clatterbot Rex', '20 G +25|x2|-5; 46 G~ +60%|/2; 72 B 0; 94 R 26@0; 118 G W10:spray|+50|-15; 142 C 12@R; 166 B 0.5; 174 P -0.5; 198 G~ +50|-20%|+35%; 224 R 16h@-0.4,16h@0.4; 250 G W15:twin|x1.5; 274 B 0.3; 286 B 0.8; 310 C 10@L; 334 G~ +90|+50%|-40; 360 R 48@0; 386 G +60|+30%', { hp: 500, par: 120, stairs: 140, rm: 3.25, bite: 1.6, tempo: 1.2 }],
  // ---- The Kitchen
  ['Quick Flick', '22 G +25|x2; 48 G f+40|+20; 76 R 26@0; 102 G +50%|+35|-10; 128 R 12h@0.4; 152 C 10@L; 176 G W20:drizzle|+45; 204 R 40@0; 230 G~ -10&x2|/2|+60; 256 R 18h@-0.3; 282 G +70|+40%', { hp: 200, par: 100, stairs: 150, rm: 3.25, bite: 1.6 }],
  ['Mind the Gap', '22 G +25|x2; 46 H -1:0; 70 G +50%|+30|-10; 94 H 0:1; 100 H -1:-0.4; 124 R 24@0; 148 C 10@R; 172 G~ x2&-30|+35; 196 H -0.4:0.4; 220 G p+40|+50|-20%; 246 R 32@0.3; 270 H -1:0.2; 294 G +70|+45%|/2; 318 H 0:1; 324 P -0.5', { hp: 210, par: 110, stairs: 150, rm: 3.25, bite: 1.6 }],
  ['Rolling Dough', '20 G +25|x2|-5; 44 P 0; 50 P 0.8; 72 G +50%|+0^3; 98 H -1:-0.2; 104 P 0.5; 128 R 28@0; 152 G W20:blob|+50|-15; 176 C 10@L; 198 P -0.6; 204 H 0.2:1; 228 G~ -20&x2|+40%; 254 R 16h@0.4,18@-0.4; 280 P 0; 286 P -0.8; 292 P 0.8; 316 G +80|+50%|-30; 340 C 10@R', { hp: 370, par: 110, stairs: 150, rm: 3.5, bite: 1.6 }],
  ['Boil Over', '20 G +30|x2; 44 G~ +50%|-10|+20; 70 R 32@0; 94 B 0.2; 116 G f+40|+40; 140 H -0.3:1; 164 C 12@L; 188 G /2|+60|+10^4; 214 R 20h@0; 240 H -1:0.3; 246 B 0.6; 270 G~ x2&-60|+25%; 296 A; 350 R 40@-0.4,40@0.4; 378 G +100|+45%|-30&x1.5', { hp: 260, par: 250, stairs: 330, rm: 2.5 }],
  ['Spice Rack', '20 G +30|x2|-10; 44 H -1:-0.5; 44 H 0.5:1; 68 G W20:drizzle|+50%; 94 R 14h@-0.5,14h@0.5; 120 G~ +50|+40%|/2; 146 P 0; 152 H -1:0; 176 C 12@R; 200 G +10^4|+70; 226 R 46@0; 252 B 0.4; 264 H 0:1; 288 G~ -25&x2|-40|+90; 314 R 22h@0.2; 340 G p+50|+80|r+8; 366 C 10@L', { hp: 470, par: 280, stairs: 360, rm: 1.5 }],
  ['Crumbs', '20 G +30|x2; 42 R 10@-0.6; 52 R 10@0.6; 62 R 10@0; 86 G +50%|+40|-10; 110 H -0.5:0.5; 134 G~ W25:blob|+60; 160 R 34@0.3; 184 C 12@L; 208 P -0.5; 214 P 0.5; 238 G -30%|-25|-40; 262 R 12h@-0.6; 272 R 12h@0.6; 282 R 12h@0; 308 H -1:0.1; 332 G~ x2&-70|+30%; 358 R 54@0; 384 G +120|+45%|/3', { hp: 250, par: 190, stairs: 260 }],
  ['Hot Plate', '20 G +30|x2|+10; 44 B 0; 50 H -1:-0.3; 74 G~ +60%|-15; 100 R 18h@0; 124 G f+50|+60|-20&x1.5; 148 H 0.3:1; 154 B 0.5; 178 C 12@R; 202 G +0^4|+70|-30; 228 R 40@-0.3,16h@0.5; 254 P 0.2; 260 H -1:-0.4; 284 G~ W20:blob|+80|/2; 310 A; 364 R 26h@0; 390 G +90|+35%; 414 C 12@L', { hp: 240, par: 130, stairs: 190, rm: 3.5, bite: 1.6 }],
  ['Old Whistler', '20 G +30|x2|-10; 44 G f+40|+50%; 70 R 34@0; 94 H -1:0; 100 P 0.5; 124 G~ +60|/2|+45%; 150 C 12@L; 174 B 0.3; 180 H 0.2:1; 204 G W30:drizzle|+80|-25; 230 R 18h@-0.4,18h@0.4; 256 G~ p+50|x2&-80; 282 H -0.5:0.5; 288 B 0.8; 312 C 12@R; 336 G -20%|-50|-10&/2; 362 R 58@0; 388 G~ +120|+40%|/2', { hp: 390, par: 190, stairs: 250, rm: 1.75, tempo: 1.25 }],
  // ---- The Garden
  ['Lucky Dip', '22 G +30|x2; 48 G ?|+20; 76 R 28@0; 102 G +50%|?|-10; 128 C 12@L; 152 G~ =120|+40%; 178 R 18!@0.5; 204 G W30:streak|+70|?; 230 H -1:0; 254 G f+40|?; 280 R 4b@0.3; 306 G +100|=250|+35%', { hp: 770, par: 210, stairs: 220, rm: 3.25, bite: 1.6 }],
  ['The Back Path', '22 G +30|x2; 46 S R 70: 16 G +30, 34 B, 52 G +60%; 62 G -10|+10; 98 G /2|+15; 130 R 32@0; 154 C 12@L; 178 G~ +50|-20%|+35%; 204 S L 80: 18 G x1.5, 38 H -1:0, 44 P, 62 G +80; 224 G -20|+20; 262 G /2|+30; 300 R 26!@0; 326 G! +80|=260|+30%', { hp: 270, par: 220, stairs: 240, rm: 3.5, bite: 1.6 }],
  ['Stinging Nettles', '20 G +30|x2|-5; 44 R 12!@-0.5; 54 R 12!@0.5; 78 G ?|+60%; 104 B 0.2; 110 H -1:-0.2; 134 R 5b@0; 158 C 12@R; 182 G~ +70|/2|+45%; 208 R 18!@0,18!@0.8; 234 G W25:streak|+80; 258 P -0.5; 264 P 0.5; 288 G +10^4|?|=300; 314 R 46@0; 340 G~ x1.5|-40; 366 C 10@L', { hp: 330, par: 360, stairs: 400, rm: 2.25 }],
  ['Hide and Seek', '20 G ?|?; 46 G! +60%|+30|-10; 72 R 30@0.3; 96 S L 76: 16 G +40, 36 B, 44 B, 60 G x1.5; 114 G -15|+15; 150 G /2|?; 196 C 12@R; 220 G~ ?|+80|-30%; 246 R 20!@-0.4,18h@0.4; 272 A; 326 G! =280|+35%; 352 H -0.4:0.4; 376 R 6b@-0.4,6b@0.4; 402 G +120|x1.5|?', { hp: 300, par: 280, stairs: 330 }],
  ['Dew Drops', '20 G +35|x2; 44 H -1:-0.4; 44 H 0.4:1; 68 G~ +60%|-10|?; 94 R 22!@0; 118 G p+40|+70|=140; 142 H -0.2:1; 148 B 0.5; 172 C 14@L; 196 S R 84: 18 G x1.5, 36 H 0:1, 52 P, 68 G +100; 216 G -25|+25; 256 G /2|+40; 304 R 24h@0.3,28@-0.4; 330 G~ -30%|-60|-20&/2; 356 R 24!@0.5; 382 G ?|+110|+35%', { hp: 240, par: 130, stairs: 150, rm: 3.5, bite: 1.6 }],
  ['Slug Trail', '20 G +35|x2|?; 44 P 0; 50 P -0.8; 74 G~ +60%|-20; 100 R 38@0; 124 G +0^5|+80|/2; 150 C 14@R; 174 R 14!@-0.6,14!@0,14!@0.6; 200 G W25:streak|+90; 226 H -1:0.2; 232 B 0.3; 256 S L 80: 16 G +60, 34 P, 40 B, 62 G x1.5; 276 G -30|?; 314 G /2|+50; 362 R 7b@0; 388 G~! +100|=320|+30%; 414 C 12@L', { hp: 450, par: 280, stairs: 320, rm: 2.5 }],
  ['Overgrown', '20 G +35|x2; 44 G~ ?|+60%|-15; 70 R 20!@0.4,20@-0.4; 96 B 0; 102 B 0.5; 126 G f+40|+80|r+8; 150 H -1:0; 156 P 0.5; 180 C 14@L; 204 G +90|?|=260; 230 R 28h@0; 256 S R 84: 18 G x1.5, 38 B, 46 H -1:0, 66 G +120; 276 G -30|+30; 318 G ?|/2; 364 R 28!@-0.3,28!@0.3; 390 G~ W55:streak|+150; 416 A', { hp: 550, par: 270, stairs: 290, rm: 2.75, bite: 1.3 }],
  ['King Prickle', '20 G +35|x2|-10; 44 G ?|+60%; 70 R 24!@0; 94 H -0.5:0.5; 118 G~ +80|/2|=150; 142 C 14@R; 166 B 0.2; 172 P -0.5; 196 S L 84: 18 G +50, 38 P, 44 B, 66 G x1.5; 216 G -30|+20; 258 G ?|/2; 304 R 6b@-0.4,6b@0.4; 330 G W50:streak|+100|p+50; 356 H -1:0.3; 380 C 14@L; 404 G~! -25%|-60|-30&x1.2; 430 R 60@0; 456 G ?|+120|=400', { hp: 900, par: 340, stairs: 300, rm: 3.25, bite: 1.6, tempo: 1.3 }],
  // ---- The Rooftops
  ['Double Cross', '22 G +40|x2; 48 G~~ +60%|-10; 76 R 32@0; 102 G~~ +50|/2|+45%; 128 C 14@L; 152 G W30:twin|+80; 178 R 20!@0.4,14h@-0.4; 204 G~~ -20&x1.5|+30%; 230 H -1:0; 254 G W40:twin|+100|f+40; 280 R 48@0; 306 G~~ +150|=380|+40%', { hp: 330, par: 320, stairs: 370, rm: 3, bite: 1.3 }],
  ['Chimney Dash', '20 G +40|x2|-10; 44 P 0; 50 P 0.8; 56 P -0.8; 80 G~ +60%|?; 106 H -1:-0.3; 106 H 0.3:1; 130 R 26!@0; 154 G p+50|+90|/2; 178 C 14@R; 202 B 0.2; 208 H -0.3:1; 232 G~~ +100|-30%|x2&-90; 258 R 6b@0.3; 282 S R 84: 18 G x1.5, 36 B, 44 H -1:0, 66 G +120; 302 G -30|+30; 344 G /2|?; 390 R 54@-0.3; 416 G! +100|+30%|=420', { hp: 330, par: 350, stairs: 420, rm: 2.5 }],
  ['High Wire', '20 G +40|x2; 44 H -1:-0.2; 44 H 0.2:1; 60 H -1:-0.2; 60 H 0.2:1; 84 G~~ +60%|-15; 110 R 18!@-0.5,18!@0.5; 136 G ?|+90|W10:blob; 160 B 0; 166 B 0.5; 190 C 14@L; 214 G +0^5|+100|=220; 240 R 32h@0; 266 H -1:0.3; 272 P 0.6; 296 G~~ f+50|+110|-40&x1.5; 322 A; 376 R 36!@0; 402 G~ -35%|-90|/2; 428 C 12@R', { hp: 290, par: 210, stairs: 280 }],
  ['Night Shift', '20 G +40|x2|?; 44 R 14!@0; 54 R 14!@-0.7; 64 R 14!@0.7; 88 G~~ +60%|/2; 114 B 0.3; 120 P -0.4; 144 G W10:streak|+100|+50; 168 C 14@R; 192 S L 88: 18 G x1.5, 36 P, 42 B, 50 H 0:1, 70 G +150; 212 G -40|+30; 256 G /2|?; 304 R 7b@-0.3,26h@0.4; 330 G~~ +110|-60|+35%; 356 H -0.5:0.5; 380 R 64@0; 406 G! ?|+130|x1.5&-60', { hp: 300, par: 190, stairs: 250, rm: 2.25 }],
  ['Slates', '20 G +45|x2; 44 G~~ +60%|-15|?; 70 R 38@0.3; 94 H -1:0; 100 B 0.6; 124 G +10^5|+100; 150 R 22!@-0.4,20h@0.4; 176 C 16@L; 200 G~ W40:drizzle|+120|/2; 226 P 0; 232 P 0.8; 238 H -1:-0.4; 262 G~~ +130|+40%; 288 R 8b@0; 314 G ?|p+60|+100; 340 B 0.2; 346 B 0.7; 370 C 14@R; 394 G~~ -30%|/3|-40&-10%; 420 R 70@0', { hp: 530, par: 220, stairs: 280, rm: 2 }],
  ['Gutter Run', '20 G +45|x2|-10; 44 S R 80: 16 G +50, 34 B, 40 P, 60 G x1.5; 62 G -20|+15; 100 G /2|+25; 148 R 32!@0; 172 G~~ +60%|?|-30; 198 H -1:0.2; 204 P 0.6; 228 C 16@L; 252 G W30:blob|+120; 278 R 22h@-0.5,22h@0.5,24@0; 304 S L 88: 18 G x1.5, 36 H -1:0, 42 B, 50 P, 70 G +150; 324 G -50|+40; 368 G /2|?; 416 R 8b@0.2; 442 G~~! +140|=450|+32%', { hp: 360, par: 380, stairs: 420, rm: 3.5, bite: 1.6 }],
  ['Last Light', '20 G +45|x2; 44 G~~ ?|+60%|-15; 70 R 24!@0.4,24!@-0.4; 96 B 0; 102 H -0.4:0.4; 126 G W10:streak|+110|/2; 152 R 34h@0; 176 C 16@R; 200 G~~ +130|+45%; 226 P -0.6; 232 P 0; 238 P 0.6; 262 G +0^6|?|W45:streak; 288 A; 342 R 34!@0,22h@0.7; 368 H -1:0.3; 374 B 0.4; 398 G~~ -20&x1.5|/2|+25%; 424 C 14@L; 448 R 76@0; 474 G ?|+160|f+50', { hp: 390, par: 470, stairs: 570, rm: 2.5 }],
  ['Lord Coo', '20 G +50|x2|-10; 44 G~~ +60%|/2; 70 R 36@0; 94 B 0.2; 100 P 0.5; 124 G W15:spray|+120|?; 148 C 16@L; 172 H -1:-0.3; 172 H 0.3:1; 196 G~~ +140|-40|+38%; 222 R 26!@-0.4,24h@0.4; 248 S R 88: 18 G x1.5, 36 B, 44 P, 52 H -1:0, 70 G +160; 268 G -50|+30; 312 G /2|?; 360 R 9b@0; 386 G +10^6|W35:spray|p+60; 412 H -0.5:0.5; 418 B 0.7; 442 C 16@R; 466 G~~! -30%|/3|-50&x1.3; 492 R 84@0; 518 G ?|+180|=500', { hp: 530, par: 420, stairs: 460, rm: 3.5, bite: 1.6, tempo: 1.35 }],
];

function step(t) {
  t = t.trim(); let m;
  if (t === '?') return { op: '?', n: 0 };
  if ((m = /^([fpr])([+-]\d+)$/.exec(t))) return { op: m[1], n: +m[2] };
  if ((m = /^([+-]\d+)%$/.exec(t))) return { op: '%', n: +m[1] };
  if ((m = /^=(\d+)$/.exec(t))) return { op: '=', n: +m[1] };
  if ((m = /^([+\-x\/])(\d+(?:\.\d+)?)$/.exec(t))) return { op: m[1], n: +m[2] };
  throw new Error('bad gate step "' + t + '"');
}
export function gate(s) {
  s = s.trim(); let m;
  if ((m = /^W(\d+):(\w+)$/.exec(s))) { if (!WEAPONS[m[2]]) throw new Error('no weapon "' + m[2] + '"'); return { can: true, hp0: +m[1], weapon: m[2] }; }
  if (s === 'F') s = '-25%&f+50';
  if ((m = /^\+(\d+)\^(\d+)$/.exec(s))) return { steps: [{ op: '+', n: +m[1] }], grow: +m[2], max: +m[1] + +m[2] * 30 };
  return { steps: s.split('&').map(step) };
}

// Adds one "<d> <kind> <details>" item to the level. side is 0 on the main track, -1 or 1 on a side route.
function add(lv, d, kind, rest, side) {
  const cx = side * ROUTE_X, half = side ? ROUTE_HALF : HALF, lane = v => cx + v * (side ? ROUTE_HALF - .2 : 3.4);
  if (kind[0] === 'G') lv.rows.push({ d, x0: cx - half, x1: cx + half, side, gates: rest.split('|').map(gate), swap: (kind.match(/~/g) || []).length, hide: kind.includes('!') });
  else if (kind === 'R') for (const part of (rest || '10@0').split(',')) {
    const m = /^(\d+)([hb!]*)@(-?[\d.]+)$/.exec(part.trim()); if (!m) throw new Error('bad rivals "' + part + '"');
    lv.rivals.push({ d, n: +m[1], x: lane(+m[3]), helm: m[2].includes('h'), brute: m[2].includes('b'), hunt: m[2].includes('!') });
  } else if (kind === 'P') lv.haz.push({ type: 'pin', d: d + 13, x: side ? cx : lane(+rest || 0), hw: side ? ROUTE_HALF : 1.6, v: 4 });
  else if (kind === 'B') lv.haz.push({ type: 'brush', d, cx, amp: side ? 1.1 : 3.3, w: side ? 2.6 : 1.9, ph: (+rest || 0) * 6.283, hw: side ? .7 : .95 });
  else if (kind === 'H') {
    const m = /^(-?[\d.]+):(-?[\d.]+)(?:\s+(\d+))?$/.exec(rest); if (!m) throw new Error('bad gap "' + rest + '"');
    lv.haz.push({ type: 'gap', d, len: +(m[3] || 3), a: cx + +m[1] * half, b: cx + +m[2] * half });
  } else if (kind === 'C') {
    const m = /^(\d+)@([LR])$/.exec(rest); if (!m) throw new Error('bad cage "' + rest + '"');
    lv.cages.push({ d, n: +m[1], x: (m[2] === 'L' ? -1 : 1) * (HALF - .9) });
  } else if (kind === 'A') lv.gold = { d };
  else if (kind === 'S') {
    const m = /^([LR])\s+(\d+)\s*:(.*)$/.exec(rest); if (!m) throw new Error('bad side route "' + rest + '"');
    const s = m[1] === 'L' ? -1 : 1; lv.routes.push({ side: s, d0: d, d1: d + +m[2] });
    for (const it of m[3].split(',')) { const q = /^(\d+)\s+(\S+)\s*(.*)$/.exec(it.trim()); if (!q) throw new Error('bad route item "' + it + '"'); add(lv, d + +q[1], q[2], q[3], s); }
  } else throw new Error('unknown kind "' + kind + '"');
}

export function parse(text) {
  const lv = { rows: [], rivals: [], haz: [], cages: [], gold: null, routes: [], last: 0 };
  for (const item of text.split(';')) {
    const m = /^(\d+)\s+(\S+)\s*(.*)$/.exec(item.trim()); if (!m) { if (item.trim()) throw new Error('bad item "' + item + '"'); continue; }
    add(lv, +m[1], m[2], m[3], 0);
    const r = lv.routes[lv.routes.length - 1];
    lv.last = Math.max(lv.last, +m[1], m[2] === 'S' && r ? r.d1 : 0, m[2] === 'A' ? +m[1] + 50 : 0);
  }
  for (const k of ['rows', 'rivals', 'haz', 'cages']) lv[k].sort((a, b) => a.d - b.d);
  lv.rows.forEach((r, i) => { r.i = i; });
  lv.len = lv.last + 34;
  return lv;
}

function finish(lv, i, name, o) {
  const inW = i % PER_WORLD;
  lv.index = i; lv.seed = i + 1; lv.name = name; lv.world = i < DESIGNED ? Math.floor(i / PER_WORLD) : i % 5; lv.worldKey = WORLDS[lv.world].key;
  const W = WORLDS[lv.world], grand = i < DESIGNED ? inW === PER_WORLD - 1 : i % 4 === 3;
  lv.boss = { kind: W.boss, grand, hp: o.hp, tempo: o.tempo || 1 + inW * .02 + lv.world * .04, sum: o.sum || Math.round(6 + i * .9), bite: o.bite || 1, name: grand ? W.grandName : W.bossName };
  lv.par = o.par; lv.stairs = o.stairs; lv.stairStar = o.stairStar || Math.round(o.stairs * .6 / 10) * 10;
  lv.rm = o.rm || 1; lv.hazK = o.hazK || 1;
  // So that neither a lane's place nor its colour hints at its worth, each row's lanes are dealt out by a seeded dice
  // (the level text lists them in any order), and so is which of the three lane colours each one gets.
  const R = mulberry(i * 7717 + 13);
  for (const r of lv.rows) { const g = r.gates; if (r.side === 0) for (let j = g.length - 1; j > 0; j--) { const q = Math.floor(R() * (j + 1)); [g[j], g[q]] = [g[q], g[j]]; } const c = [0, 1, 2]; for (let j = 2; j > 0; j--) { const q = Math.floor(R() * (j + 1)); [c[j], c[q]] = [c[q], c[j]]; } r.cols = c; }
  lv.tutor = i === 0;
  return lv;
}

const cache = [];
export function level(i) {
  i = Math.max(0, i | 0);
  if (cache[i]) return cache[i];
  let lv;
  if (i < DESIGNED) lv = finish(parse(T[i][1]), i, T[i][0], T[i][2]);
  else { const g = endless(i); lv = finish(parse(g.text), i, 'Endless ' + (i - DESIGNED + 1), g.o); }
  if (i < 400) cache[i] = lv;
  return lv;
}

/* Levels after the last designed one: built from the same pieces by a seeded dice, a little harder each time. */
export function endless(i) {
  const R = mulberry(i * 2654435 + 99), k = i - DESIGNED, pick = a => a[Math.floor(R() * a.length)], r2 = v => Math.round(v / 5) * 5;
  const big = 1 + k * .06, parts = []; let d = 20, cages = 0, gold = false, route = false;
  const good = () => { const t = R(); return t < .12 ? 'x2' : t < .3 ? 'x1.5' : t < .55 ? '+' + r2(25 + R() * 30) + '%' : '+' + r2(30 + R() * 80 * Math.min(big, 1.8)); };
  const bad = () => pick(['-' + r2(20 + R() * 60 * Math.min(big, 2)), '/2', '-' + r2(20 + R() * 25) + '%', '/3', '-' + r2(30 + R() * 40)]);
  const odd = () => pick(['?', 'f+' + r2(30 + R() * 30), 'p+' + r2(30 + R() * 30), 'W' + r2(45 + R() * 20 + Math.min(k, 30)) + ':' + pick(['twin', 'spray', 'blob', 'streak', 'drizzle']), '=' + r2(200 + R() * 250),
    '+' + r2(R() * 10) + '^' + (4 + Math.floor(R() * 3)), '-' + r2(20 + R() * 40) + '&x' + pick(['1.5', '2']), 'x2&-' + r2(60 + R() * 60)]);
  const len = Math.min(700, 400 + k * 8);
  parts.push(d + ' G +' + r2(40 + R() * 20) + '|x2'); d += 24;
  while (d < len) {
    const t = R();
    if (t < .44) {
      const lanes = R() < .5 ? 2 : 3, lose = R() < .1, g = [lose ? bad() : good()]; while (g.length < lanes) g.push(lose ? bad() : R() < .35 ? bad() : R() < .6 ? odd() : good());
      for (let j = g.length - 1; j > 0; j--) { const q = Math.floor(R() * (j + 1)); [g[j], g[q]] = [g[q], g[j]]; }
      parts.push(d + ' G' + pick(['', '', '~', '~~']) + (R() < .12 ? '!' : '') + ' ' + g.join('|')); d += 26;
    } else if (t < .68) {
      const n = Math.round((24 + R() * 36) * Math.min(big, 3.5)), kind = pick(['', '', 'h', '!', 'b']), split = R() < .35, m = kind === 'h' ? .6 : kind === 'b' ? .16 : 1;
      parts.push(d + ' R ' + (split ? Math.ceil(n * m / 2) + kind + '@-0.45,' + Math.ceil(n * m / 2) + kind + '@0.45' : Math.ceil(n * m) + kind + '@' + (R() * 1.2 - .6).toFixed(1))); d += 26;
    } else if (t < .86) {
      const h = pick(['P', 'B', 'H', 'PP', 'HB']);
      for (const c of h) {
        if (c === 'P') parts.push(d + ' P ' + (R() * 1.6 - .8).toFixed(1));
        else if (c === 'B') parts.push(d + ' B ' + R().toFixed(2));
        else { const a = pick([[-1, 0], [0, 1], [-.4, .4], [-1, -.3], [.3, 1], [-1, .3], [-.3, 1]]); parts.push(d + ' H ' + a[0] + ':' + a[1]); }
        d += 6;
      }
      d += 16;
    } else if (t < .93 && cages < 3) { parts.push(d + ' C ' + r2(10 + R() * 10) + '@' + pick(['L', 'R'])); cages++; d += 22; }
    else if (t < .96 && !gold && d < len - 80) { parts.push(d + ' A'); gold = true; d += 54; }
    else if (!route && d < len - 110) {
      const s = pick(['L', 'R']);
      parts.push(d + ' S ' + s + ' 84: 18 G x1.5, 36 ' + pick(['B', 'P', 'H -1:0']) + ', 46 ' + pick(['B', 'P', 'H 0:1']) + ', 66 G ' + good());
      parts.push((d + 20) + ' G ' + bad() + '|+' + r2(20 + R() * 20)); parts.push((d + 60) + ' G /2|' + odd()); route = true; d += 100;
    }
  }
  if (!cages) parts.push((d - 12) + ' C 12@' + pick(['L', 'R']));
  parts.push(d + ' R ' + Math.round(50 * Math.min(big, 3)) + '@0'); d += 26;
  parts.push(d + ' G ' + good() + '|' + bad());
  return { text: parts.join('; '), o: { hp: Math.round(650 * (1 + k * .05)), par: 300, stairs: 500, tempo: Math.min(2, 1.35 + k * .02), sum: Math.min(90, 40 + k * 2), rm: 1.3 + Math.min(k, 40) * .02, bite: 1.2 } };
}

/* ------------------------------------------------------------------ upgrades and the collection ----------------- */

export const UPGRADES = [
  { key: 'start', name: 'Head start', max: 12, cost: l => Math.round(40 * Math.pow(1.45, l)), value: l => 5 + l * 2, show: v => v + ' Dabs' },
  { key: 'fire', name: 'Quick flick', max: 12, cost: l => Math.round(50 * Math.pow(1.45, l)), value: l => 1 + l * .07, show: v => '\u00d7' + v.toFixed(2) },
  { key: 'power', name: 'Thick paint', max: 12, cost: l => Math.round(50 * Math.pow(1.45, l)), value: l => 1 + l * .1, show: v => '\u00d7' + v.toFixed(1) },
  { key: 'coin', name: 'Deep pockets', max: 12, cost: l => Math.round(60 * Math.pow(1.45, l)), value: l => 1 + l * .1, show: v => '\u00d7' + v.toFixed(1) },
];

export const COLOURS = [
  { key: 'teal', name: 'Teal', c: ['#1fc4b2', '#12958c', '#8cf0df'] },
  { key: 'sky', name: 'Sky', c: ['#3fa2f7', '#2478c8', '#a8d8ff'] },
  { key: 'lime', name: 'Lime', c: ['#8fd13f', '#5fa22a', '#d3f59a'] },
  { key: 'sun', name: 'Sunny', c: ['#ffc82e', '#d99a1c', '#fff0a8'] },
  { key: 'violet', name: 'Violet', c: ['#8f6cf0', '#6548c2', '#cdbcff'] },
  { key: 'tang', name: 'Tangerine', c: ['#ff9838', '#d06f16', '#ffd3a0'] },
  { key: 'mint', name: 'Mint', c: ['#7fe8b8', '#3fb486', '#d8ffec'] },
  { key: 'ink', name: 'Ink', c: ['#4b5a8e', '#33406c', '#9fb0e6'] },
];
export const HATS = [
  { key: 'none', name: 'No hat' },
  { key: 'hat_beret', name: 'Beret' }, { key: 'hat_cone', name: 'Party hat' }, { key: 'hat_toque', name: 'Chef hat' },
  { key: 'hat_daisy', name: 'Daisy' }, { key: 'hat_top', name: 'Top hat' }, { key: 'hat_prop', name: 'Whirly cap' },
  { key: 'hat_bow', name: 'Bow' }, { key: 'hat_crown', name: 'Crown' },
];
// The order in which chests hand out the collection.
export const PRIZES = ['hat_beret', 'c:sky', 'hat_cone', 'c:lime', 'hat_toque', 'c:sun', 'hat_daisy', 'c:violet', 'hat_top', 'c:tang', 'hat_prop', 'c:mint', 'hat_bow', 'c:ink', 'hat_crown'];
