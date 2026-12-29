// Rumpus Run: the worlds, the 40 hand-written levels, the endless levels after them, the upgrades and the collection.
//
// A level is a line of text: things on the track, separated by ';', each "<metres from the start> <kind> <details>".
//   G a|b|c        a row of gates, one per lane (two or three lanes). A gate is +N, -N, xN or /N;
//                  "+N^k" starts at +N and grows by k each time a pellet hits it; "?" is a mystery gate;
//                  "F" trades a quarter of the troop for half as much fire rate again.
//                  "G~" the gates swap places as the troop comes near, "G~~" twice.
//   R n@x, ...     blocks of n rivals centred at x (-1 is the left edge, 1 the right). "nh" wear buckets (three hits each),
//                  "n!" steer at the troop.
//   P x            a roller coming down the track at x.          B p    a swinging brush (p = where in its swing, 0 to 1).
//   H a:b          a gap in the floor from a to b.               C n@L  a cage of n strays on the left (or R) edge.
//   A              the golden Dab.
//   S R 80: ...    a side route on the right (or L), 80 m long; its own things follow as "<metres along it> <kind> <details>"
//                  separated by ','. Only good gates belong there.
// The numbers after the text are tuned by playing: hp (the boss), par (troop at the boss for the first star),
// stairs (steps to the chest), and optionally tempo (how fast the boss attacks) and sum (rivals it calls).
import { HALF, ROUTE_X, ROUTE_HALF, mulberry } from './game.js';

export const WORLDS = [
  { key: 'studio', name: 'The Studio', boss: 'gloop', bossName: 'Gloop', grandName: 'The Big Gloop', color: '#f6a54a', adds: 'Number gates, rollers, gates that grow' },
  { key: 'toyshelf', name: 'The Toy Shelf', boss: 'clatter', bossName: 'Clatterbot', grandName: 'Clatterbot Rex', color: '#6ea6f2', adds: 'Swapping gates, swinging brushes, bucket heads' },
  { key: 'kitchen', name: 'The Kitchen', boss: 'whistler', bossName: 'Whistler', grandName: 'Old Whistler', color: '#f2796e', adds: 'Quick-flick gates, gaps' },
  { key: 'garden', name: 'The Garden', boss: 'prickle', bossName: 'Prickle', grandName: 'King Prickle', color: '#6cc46a', adds: 'Mystery gates, side paths, chasers' },
  { key: 'rooftop', name: 'The Rooftops', boss: 'coo', bossName: 'Coo', grandName: 'Lord Coo', color: '#9a7fe0', adds: 'Double swaps, everything at once' },
];
export const PER_WORLD = 8, DESIGNED = 40;

const T = [
  // ---- The Studio
  ['First Dabs', '24 G +5|+10; 50 G +10|x2; 78 R 5@0; 104 C 4@R; 128 G x2|+10; 156 R 8@0.3; 182 G +20|+10', { hp: 80, par: 60, stairs: 100 }],
  ['Take Away', '22 G +10|-3; 48 G x2|/2; 74 R 8@-0.4; 98 G +15|x2; 122 C 5@L; 146 G -8|+20; 172 R 12@0; 198 G +25|-10; 222 C 4@R', { hp: 100, par: 70, stairs: 130 }],
  ['Three Doors', '22 G +8|+12|-4; 48 G x2|+10|/2; 76 R 10@0.5; 100 C 6@R; 124 G +30|x2|-10; 150 R 14@-0.3; 176 G /2|+15|+25; 204 R 10@0.6,10@-0.6; 230 G +25|+40|-15', { hp: 120, par: 100, stairs: 170 }],
  ['Roller Alley', '20 G +10|x2; 46 P -0.5; 64 P 0.5; 84 G +15|x2|-5; 110 R 12@0; 132 P 0; 152 C 6@L; 174 G +20|+30; 198 P -0.6; 204 P 0.6; 226 G +20|-10|+35; 250 R 16@0', { hp: 110, par: 60, stairs: 110 }],
  ['Pump It Up', '22 G +10|+5; 52 G +0^1|+12; 82 R 12@0; 108 G +5^1|x2; 136 C 6@R; 162 G -10|+0^2; 190 R 18@0.2; 216 G +20|+10^2|/2; 242 P 0; 262 G +30|+15', { hp: 130, par: 150, stairs: 240 }],
  ['Gold Fever', '20 G +12|x2; 46 G x2|-5|+10; 72 R 14@-0.4; 96 A; 150 G +0^2|+25|-12; 176 C 8@L; 200 R 20@0.3; 226 P 0.5; 246 G +40|+20; 272 C 6@R', { hp: 120, par: 100, stairs: 170 }],
  ['Crimson Parade', '20 G +15|x2; 44 R 10@0; 66 G x2|+20|/2; 90 R 14@-0.5,14@0.5; 116 C 8@R; 138 G +10^2|+30; 164 R 24@0; 190 G -15|+25|+30; 214 P -0.4; 232 R 16@0.5; 250 R 16@-0.5; 276 G +35|+50; 300 R 30@0', { hp: 140, par: 130, stairs: 210 }],
  ['The Big Gloop', '20 G +15|x2|+5; 46 G x2|-6|+0^2; 72 R 16@0.4; 94 P -0.5; 112 C 8@L; 136 G /2|+30|+40; 160 A; 214 R 22@-0.3; 238 G +10^2|+35; 262 P 0; 268 P 0.9; 290 C 8@R; 312 G +45|-20|+60; 338 R 28@0', { hp: 240, par: 170, stairs: 270, tempo: 1.15 }],
  // ---- The Toy Shelf
  ['Switcheroo', '22 G +15|x2; 50 G~ x2|-8; 78 R 12@0; 104 G~ +30|/2; 130 C 8@L; 156 G +10|x2|-10; 184 G~ +40|-20; 210 R 20@0.3; 238 G~ +50|/2|+25', { hp: 150, par: 170, stairs: 270 }],
  ['Swing Time', '22 G +15|x2; 48 B 0; 70 G x2|+20|-5; 96 R 14@-0.4; 120 B 0.5; 142 C 8@R; 166 G~ x2|-10; 192 B 0.25; 200 P 0.6; 224 G +40|+25|/2; 250 R 22@0; 276 B 0.7; 296 G +30|+60', { hp: 140, par: 120, stairs: 200 }],
  ['Bucket Heads', '22 G +15|x2; 48 G x2|+25|-5; 74 R 6h@0; 100 G +0^2|+30; 126 C 8@L; 150 R 8h@0.5,10@-0.5; 178 G~ x2|/2; 204 B 0.3; 226 R 12h@0; 252 G +50|+30|-20; 278 R 10h@-0.5,10h@0.5; 304 C 8@R', { hp: 160, par: 190, stairs: 300 }],
  ['Block Party', '20 G +20|x2|+5; 44 G~ x2|-10; 70 P -0.5; 76 P 0.5; 98 R 18@0; 122 G +10^3|+40|/2; 148 B 0.1; 170 C 10@R; 194 G~ +60|/2|+30; 220 R 10h@0.3; 244 A; 300 G x2|-25; 326 R 26@-0.2; 350 G +80|+40', { hp: 200, par: 360, stairs: 550 }],
  ['Tick Tock', '22 G +20|x2; 46 B 0; 58 B 0.5; 82 G x2|+30|-10; 108 R 16@0.5; 130 G~ /2|+40; 156 B 0.3; 168 P 0; 190 C 10@L; 214 G +0^3|+45|-20; 240 R 14h@0; 266 B 0.8; 278 B 0.3; 302 G~ x2|-30|+70; 328 R 30@0.2', { hp: 190, par: 260, stairs: 400 }],
  ['Marble Run', '20 G +20|x2|-5; 44 P 0; 52 P -0.8; 60 P 0.8; 84 G~ x2|+20; 110 R 20@0; 134 P -0.4; 140 P 0.4; 164 G +40|/2|+50; 188 C 10@R; 212 B 0.4; 236 G~ +10^3|+45; 262 R 12h@-0.4,12h@0.4; 288 P 0; 294 P 0.7; 318 G x2|-30|+90; 344 C 8@L; 366 R 34@0', { hp: 210, par: 270, stairs: 420 }],
  ['Shelf Life', '20 G +25|x2; 44 G~ x2|-10|+15; 70 R 16@-0.5,8h@0.5; 96 B 0.2; 118 G /2|+45|+0^3; 144 C 10@L; 168 A; 224 G~ +60|-25; 250 R 18h@0; 276 B 0.6; 284 P 0.5; 308 G +70|x2|/2; 334 R 26@0.4,26@-0.4; 362 G~ +50|+100; 388 C 10@R', { hp: 220, par: 370, stairs: 570 }],
  ['Clatterbot Rex', '20 G +25|x2|-5; 46 G~ x2|/2; 72 B 0; 94 R 20@0; 118 G +10^3|+50|-15; 142 C 12@R; 166 B 0.5; 174 P -0.5; 198 G~ +50|-20|+60; 224 R 14h@-0.4,14h@0.4; 250 G /2|x2; 274 B 0.3; 286 B 0.8; 310 C 10@L; 334 G~ +90|+45|-40; 360 R 36@0; 386 G +60|+80', { hp: 320, par: 430, stairs: 660, tempo: 1.2 }],
  // ---- The Kitchen
  ['Quick Flick', '22 G +25|x2; 48 G F|+15; 76 R 20@0; 102 G x2|+30|-10; 128 R 10h@0.4; 152 C 10@L; 176 G F|+40; 204 R 30@0; 230 G~ x2|/2|+60; 256 R 16h@-0.3; 282 G +80|+50', { hp: 210, par: 230, stairs: 370 }],
  ['Mind the Gap', '22 G +25|x2; 46 H -1:0; 70 G x2|+30|-10; 94 H 0:1; 100 H -1:-0.4; 124 R 18@0; 148 C 10@R; 172 G~ x2|-15; 196 H -0.4:0.4; 220 G F|+50|+40; 246 R 24@0.3; 270 H -1:0.2; 294 G +70|+45|/2; 318 H 0:1; 324 P -0.5', { hp: 210, par: 150, stairs: 250 }],
  ['Rolling Dough', '20 G +25|x2|-5; 44 P 0; 50 P 0.8; 72 G x2|+0^3; 98 H -1:-0.2; 104 P 0.5; 128 R 20@0; 152 G F|+50|-15; 176 C 10@L; 198 P -0.6; 204 H 0.2:1; 228 G~ x2|/2; 254 R 14h@0.4,14@-0.4; 280 P 0; 286 P -0.8; 292 P 0.8; 316 G +80|+50|-30; 340 C 10@R', { hp: 200, par: 200, stairs: 310 }],
  ['Boil Over', '20 G +30|x2; 44 G~ x2|-10|+20; 70 R 24@0; 94 B 0.2; 116 G F|+40; 140 H -0.3:1; 164 C 12@L; 188 G /2|+60|+10^4; 214 R 18h@0; 240 H -1:0.3; 246 B 0.6; 270 G~ x2|-30; 296 A; 350 R 30@-0.4,30@0.4; 378 G +100|+60|/2', { hp: 240, par: 390, stairs: 590 }],
  ['Spice Rack', '20 G +30|x2|-10; 44 H -1:-0.5; 44 H 0.5:1; 68 G F|x2; 94 R 12h@-0.5,12h@0.5; 120 G~ +50|+40|/2; 146 P 0; 152 H -1:0; 176 C 12@R; 200 G +10^4|+70; 226 R 34@0; 252 B 0.4; 264 H 0:1; 288 G~ x2|-40|+90; 314 R 20h@0.2; 340 G F|+80|+60; 366 C 10@L', { hp: 260, par: 380, stairs: 590 }],
  ['Crumbs', '20 G +30|x2; 42 R 8@-0.6; 52 R 8@0.6; 62 R 8@0; 86 G x2|+40|-10; 110 H -0.5:0.5; 134 G~ F|+60; 160 R 26@0.3; 184 C 12@L; 208 P -0.5; 214 P 0.5; 238 G /2|+60|+70; 262 R 10h@-0.6; 272 R 10h@0.6; 282 R 10h@0; 308 H -1:0.1; 332 G~ x2|-40; 358 R 40@0; 384 G +120|+70|/3', { hp: 260, par: 330, stairs: 510 }],
  ['Hot Plate', '20 G +30|x2|+10; 44 B 0; 50 H -1:-0.3; 74 G~ x2|-15; 100 R 16h@0; 124 G F|+60|/2; 148 H 0.3:1; 154 B 0.5; 178 C 12@R; 202 G +0^4|+70|-30; 228 R 30@-0.3,14h@0.5; 254 P 0.2; 260 H -1:-0.4; 284 G~ x2|+80|/2; 310 A; 364 R 24h@0; 390 G +90|+120; 414 C 12@L', { hp: 270, par: 330, stairs: 510 }],
  ['Old Whistler', '20 G +30|x2|-10; 44 G F|x2; 70 R 26@0; 94 H -1:0; 100 P 0.5; 124 G~ +60|/2|+50; 150 C 12@L; 174 B 0.3; 180 H 0.2:1; 204 G +10^4|+80|-25; 230 R 16h@-0.4,16h@0.4; 256 G~ F|x2; 282 H -0.5:0.5; 288 B 0.8; 312 C 12@R; 336 G +70|-50|+100; 362 R 44@0; 388 G~ +120|+60|/2', { hp: 390, par: 440, stairs: 650, tempo: 1.25 }],
  // ---- The Garden
  ['Lucky Dip', '22 G +30|x2; 48 G ?|+20; 76 R 22@0; 102 G x2|?|-10; 128 C 12@L; 152 G~ +60|/2; 178 R 14!@0.5; 204 G ?|+70|+50; 230 H -1:0; 254 G F|?; 280 R 30@0.3; 306 G +100|?|+60', { hp: 400, par: 190, stairs: 310 }],
  ['The Back Path', '22 G +30|x2; 46 S R 70: 16 G +30, 34 B, 52 G x2; 62 G -10|+10; 98 G /2|+15; 130 R 24@0; 154 C 12@L; 178 G~ +50|-20|+40; 204 S L 80: 18 G x2, 38 H -1:0, 44 P, 62 G +80; 224 G -20|+20; 262 G /2|+30; 300 R 20!@0; 326 G +80|?|+70', { hp: 250, par: 210, stairs: 340 }],
  ['Stinging Nettles', '20 G +30|x2|-5; 44 R 10!@-0.5; 54 R 10!@0.5; 78 G ?|x2; 104 B 0.2; 110 H -1:-0.2; 134 R 16h@0; 158 C 12@R; 182 G~ +70|/2|+60; 208 R 14!@0,14!@0.8; 234 G F|+80; 258 P -0.5; 264 P 0.5; 288 G +10^4|?|+90; 314 R 36@0; 340 G~ x2|-40; 366 C 10@L', { hp: 280, par: 510, stairs: 770 }],
  ['Hide and Seek', '20 G ?|?; 46 G x2|+30|-10; 72 R 24@0.3; 96 S L 76: 16 G +40, 36 B, 44 B, 60 G x2; 114 G -15|+15; 150 G /2|?; 196 C 12@R; 220 G~ ?|+80|-30; 246 R 16!@-0.4,16h@0.4; 272 A; 326 G +90|?; 352 H -0.4:0.4; 376 R 40@0; 402 G +120|+70|?', { hp: 290, par: 250, stairs: 380 }],
  ['Dew Drops', '20 G +35|x2; 44 H -1:-0.4; 44 H 0.4:1; 68 G~ x2|-10|?; 94 R 18!@0; 118 G F|+70|+40; 142 H -0.2:1; 148 B 0.5; 172 C 14@L; 196 S R 84: 18 G x2, 36 H 0:1, 52 P, 68 G +100; 216 G -25|+25; 256 G /2|+40; 304 R 22h@0.3,22@-0.4; 330 G~ +100|/2; 356 R 20!@0.5; 382 G ?|+110|+90', { hp: 290, par: 280, stairs: 420 }],
  ['Slug Trail', '20 G +35|x2|?; 44 P 0; 50 P -0.8; 74 G~ x2|-20; 100 R 30@0; 124 G +0^5|+80|/2; 150 C 14@R; 174 R 12!@-0.6,12!@0,12!@0.6; 200 G ?|+90; 226 H -1:0.2; 232 B 0.3; 256 S L 80: 16 G +60, 34 P, 40 B, 62 G x2; 276 G -30|?; 314 G /2|+50; 362 R 26h@0; 388 G~ +100|-50|+120; 414 C 12@L', { hp: 310, par: 320, stairs: 480 }],
  ['Overgrown', '20 G +35|x2; 44 G~ ?|x2|-15; 70 R 16!@0.4,16@-0.4; 96 B 0; 102 B 0.5; 126 G F|+80|/2; 150 H -1:0; 156 P 0.5; 180 C 14@L; 204 G +90|?|+60; 230 R 26h@0; 256 S R 84: 18 G x2, 38 B, 46 H -1:0, 66 G +120; 276 G -30|+30; 318 G ?|/2; 364 R 24!@-0.3,24!@0.3; 390 G~ +80|+150; 416 A', { hp: 330, par: 480, stairs: 720 }],
  ['King Prickle', '20 G +35|x2|-10; 44 G ?|x2; 70 R 20!@0; 94 H -0.5:0.5; 118 G~ +80|/2|+50; 142 C 14@R; 166 B 0.2; 172 P -0.5; 196 S L 84: 18 G +50, 38 P, 44 B, 66 G x2; 216 G -30|+20; 258 G ?|/2; 304 R 20h@-0.4,20h@0.4; 330 G F|+100|?; 356 H -1:0.3; 380 C 14@L; 404 G~ +90|-60|+140; 430 R 50@0; 456 G ?|+120', { hp: 430, par: 390, stairs: 570, tempo: 1.3 }],
  // ---- The Rooftops
  ['Double Cross', '22 G +40|x2; 48 G~~ x2|-10; 76 R 24@0; 102 G~~ +50|/2|+70; 128 C 14@L; 152 G ?|+80; 178 R 16!@0.4,12h@-0.4; 204 G~~ +90|-30; 230 H -1:0; 254 G F|+100|+60; 280 R 36@0; 306 G~~ +150|/2|+80', { hp: 300, par: 400, stairs: 610 }],
  ['Chimney Dash', '20 G +40|x2|-10; 44 P 0; 50 P 0.8; 56 P -0.8; 80 G~ x2|?; 106 H -1:-0.3; 106 H 0.3:1; 130 R 20!@0; 154 G F|+90|/2; 178 C 14@R; 202 B 0.2; 208 H -0.3:1; 232 G~~ +100|-30|+70; 258 R 20h@0.3; 282 S R 84: 18 G x2, 36 B, 44 H -1:0, 66 G +120; 302 G -30|+30; 344 G /2|?; 390 R 40@-0.3; 416 G +100|+150', { hp: 310, par: 320, stairs: 490 }],
  ['High Wire', '20 G +40|x2; 44 H -1:-0.2; 44 H 0.2:1; 60 H -1:-0.2; 60 H 0.2:1; 84 G~~ x2|-15; 110 R 14!@-0.5,14!@0.5; 136 G ?|+90|+50; 160 B 0; 166 B 0.5; 190 C 14@L; 214 G +0^5|+100|/2; 240 R 28h@0; 266 H -1:0.3; 272 P 0.6; 296 G~~ F|+110|-40; 322 A; 376 R 30!@0; 402 G~ +120|/2|+160; 428 C 12@R', { hp: 350, par: 380, stairs: 580 }],
  ['Night Shift', '20 G +40|x2|?; 44 R 12!@0; 54 R 12!@-0.7; 64 R 12!@0.7; 88 G~~ x2|/2; 114 B 0.3; 120 P -0.4; 144 G F|+100|+50; 168 C 14@R; 192 S L 88: 18 G x2, 36 P, 42 B, 50 H 0:1, 70 G +150; 212 G -40|+30; 256 G /2|?; 304 R 24h@-0.3,24h@0.4; 330 G~~ +110|-60|+120; 356 H -0.5:0.5; 380 R 50@0; 406 G ?|+130|+150', { hp: 330, par: 280, stairs: 430 }],
  ['Slates', '20 G +45|x2; 44 G~~ x2|-15|?; 70 R 30@0.3; 94 H -1:0; 100 B 0.6; 124 G +10^5|+100; 150 R 18!@-0.4,18h@0.4; 176 C 16@L; 200 G~ F|+120|/2; 226 P 0; 232 P 0.8; 238 H -1:-0.4; 262 G~~ +130|-50; 288 R 30h@0; 314 G ?|+140|+100; 340 B 0.2; 346 B 0.7; 370 C 14@R; 394 G~~ +150|/3|+200; 420 R 56@0', { hp: 320, par: 500, stairs: 760 }],
  ['Gutter Run', '20 G +45|x2|-10; 44 S R 80: 16 G +50, 34 B, 40 P, 60 G x2; 62 G -20|+15; 100 G /2|+25; 148 R 26!@0; 172 G~~ x2|?|-30; 198 H -1:0.2; 204 P 0.6; 228 C 16@L; 252 G F|+120; 278 R 20h@-0.5,20h@0.5,20@0; 304 S L 88: 18 G x2, 36 H -1:0, 42 B, 50 P, 70 G +150; 324 G -50|+40; 368 G /2|?; 416 R 44@0.2; 442 G~~ +140|-80|+180', { hp: 310, par: 380, stairs: 580 }],
  ['Last Light', '20 G +45|x2; 44 G~~ ?|x2|-15; 70 R 20!@0.4,20!@-0.4; 96 B 0; 102 H -0.4:0.4; 126 G F|+110|/2; 152 R 30h@0; 176 C 16@R; 200 G~~ +130|-40; 226 P -0.6; 232 P 0; 238 P 0.6; 262 G +0^6|?|+140; 288 A; 342 R 28!@0,20h@0.7; 368 H -1:0.3; 374 B 0.4; 398 G~~ +150|/2|+180; 424 C 14@L; 448 R 60@0; 474 G ?|+160', { hp: 350, par: 560, stairs: 830 }],
  ['Lord Coo', '20 G +50|x2|-10; 44 G~~ x2|/2; 70 R 28@0; 94 B 0.2; 100 P 0.5; 124 G F|+120|?; 148 C 16@L; 172 H -1:-0.3; 172 H 0.3:1; 196 G~~ +140|-40|+80; 222 R 22!@-0.4,22h@0.4; 248 S R 88: 18 G x2, 36 B, 44 P, 52 H -1:0, 70 G +160; 268 G -50|+30; 312 G /2|?; 360 R 34h@0; 386 G +10^6|+150|-60; 412 H -0.5:0.5; 418 B 0.7; 442 C 16@R; 466 G~~ +160|/3|+220; 492 R 70@0; 518 G ?|+180', { hp: 470, par: 500, stairs: 720, tempo: 1.35 }],
];

function gate(s) {
  s = s.trim();
  if (s === '?') return { op: '?', n: 0 };
  if (s === 'F') return { op: 'F', n: 0 };
  const m = /^([+\-x\/])(\d+)(?:\^(\d+))?$/.exec(s);
  if (!m) throw new Error('bad gate "' + s + '"');
  const g = { op: m[1], n: +m[2] };
  if (m[3]) { g.grow = +m[3]; g.max = g.n + g.grow * 30; }
  return g;
}

// Adds one "<d> <kind> <details>" item to the level. side is 0 on the main track, -1 or 1 on a side route.
function add(lv, d, kind, rest, side) {
  const cx = side * ROUTE_X, half = side ? ROUTE_HALF : HALF, lane = v => cx + v * (side ? ROUTE_HALF - .2 : 3.4);
  if (kind[0] === 'G') lv.rows.push({ d, x0: cx - half, x1: cx + half, side, gates: rest.split('|').map(gate), swap: kind.length - 1 });
  else if (kind === 'R') for (const part of (rest || '10@0').split(',')) {
    const m = /^(\d+)([h!]*)@(-?[\d.]+)$/.exec(part.trim()); if (!m) throw new Error('bad rivals "' + part + '"');
    lv.rivals.push({ d, n: +m[1], x: lane(+m[3]), helm: m[2].includes('h'), hunt: m[2].includes('!') });
  } else if (kind === 'P') lv.haz.push({ type: 'pin', d: d + 16, x: side ? cx : lane(+rest || 0), hw: side ? ROUTE_HALF : 1.6, v: 4 });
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
  lv.len = lv.last + 34;
  return lv;
}

function finish(lv, i, name, o) {
  const w = WORLDS[Math.min(4, Math.floor(i / PER_WORLD)) % 5], inW = i % PER_WORLD;
  lv.index = i; lv.seed = i + 1; lv.name = name; lv.world = i < DESIGNED ? Math.floor(i / PER_WORLD) : i % 5; lv.worldKey = WORLDS[lv.world].key;
  const W = WORLDS[lv.world], grand = i < DESIGNED ? inW === PER_WORLD - 1 : i % 4 === 3;
  lv.boss = { kind: W.boss, grand, hp: o.hp, tempo: o.tempo || 1 + inW * .02 + lv.world * .04, sum: o.sum || Math.round(6 + i * .9), name: grand ? W.grandName : W.bossName };
  lv.par = o.par; lv.stairs = o.stairs; lv.stairStar = o.stairStar || Math.round(o.stairs * .6 / 10) * 10;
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
  const good = () => R() < .16 ? 'x2' : '+' + r2(30 + R() * 80 * Math.min(big, 1.8));
  const bad = () => pick(['-' + r2(20 + R() * 60 * Math.min(big, 2)), '/2', '/2', '/3', '-' + r2(30 + R() * 40)]);
  const odd = () => pick(['?', '?', 'F', '+' + r2(R() * 10) + '^' + (4 + Math.floor(R() * 3))]);
  const len = Math.min(700, 400 + k * 8);
  parts.push(d + ' G +' + r2(40 + R() * 20) + '|x2'); d += 24;
  while (d < len) {
    const t = R();
    if (t < .44) {
      const lanes = R() < .5 ? 2 : 3, g = [good()]; while (g.length < lanes) g.push(R() < .5 ? bad() : R() < .5 ? odd() : good());
      for (let j = g.length - 1; j > 0; j--) { const q = Math.floor(R() * (j + 1)); [g[j], g[q]] = [g[q], g[j]]; }
      parts.push(d + ' G' + pick(['', '', '~', '~~']) + ' ' + g.join('|')); d += 26;
    } else if (t < .68) {
      const n = Math.round((24 + R() * 36) * Math.min(big, 3.5)), kind = pick(['', '', 'h', '!']), split = R() < .35;
      parts.push(d + ' R ' + (split ? Math.ceil(n / 2) + kind + '@-0.45,' + Math.ceil(n / 2) + kind + '@0.45' : (kind === 'h' ? Math.ceil(n * .6) : n) + kind + '@' + (R() * 1.2 - .6).toFixed(1))); d += 26;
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
      parts.push(d + ' S ' + s + ' 84: 18 G x2, 36 ' + pick(['B', 'P', 'H -1:0']) + ', 46 ' + pick(['B', 'P', 'H 0:1']) + ', 66 G ' + good());
      parts.push((d + 20) + ' G ' + bad() + '|+' + r2(20 + R() * 20)); parts.push((d + 60) + ' G /2|' + odd()); route = true; d += 100;
    }
  }
  if (!cages) parts.push((d - 12) + ' C 12@' + pick(['L', 'R']));
  parts.push(d + ' R ' + Math.round(50 * Math.min(big, 3)) + '@0'); d += 26;
  parts.push(d + ' G ' + good() + '|' + bad());
  return { text: parts.join('; '), o: { hp: Math.round(500 * (1 + k * .05)), par: 300, stairs: 500, tempo: Math.min(2, 1.3 + k * .02), sum: Math.min(90, 40 + k * 2) } };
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
