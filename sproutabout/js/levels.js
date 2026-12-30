// Sproutabout: the five worlds, the 40 hand-written levels, the endless garden after them, the Pests, the upgrades and
// the pots and flowers.
//
// A level is a string of phrases. A phrase is the name of an entry in PHRASES or rows written out in [square brackets].
// Rows are separated by "/". A row is a list of cells, left to right (1 to 5 across); "8: ..." sets the metres from the
// row before (GAP otherwise); "? ..." hides a gate row's labels until the Sprout is close.
//   Sprouts, relative to the number a well-played Sprout has when it gets there:
//     e the same (merge)   h half   q a quarter   t an eighth   d double   D four times   o one and a half   n a near miss, a bit bigger
//     a plain number (16) is that number whatever the Sprout is.   e~ hops from side to side.   e^ is carried by a bee.
//     e* (any cell with a star) is the cell the "well-played Sprout" takes on that row, when it is not the best at a glance.
//   .   nothing          $   three seed packets        L   a ladybird (takes one bump)
//   Y   garden shears (halve)       Y~  shears that slide        W   a watering can sweeping the path (doubles)
//   @   a snail at the end of its slime trail (slime slows; the snail takes the last follower)
//   +5 -3 x2 /2          a compost gate with plain numbers;  +~.5 and -~.3 are shares of the Sprout's number at that row
// Zones cover the next N rows:
//   ~ N 101     a pond: 1 marks the lanes with lily pads (falling in halves the Sprout)
//   # N 2       hedge walls making 2 (or 3) corridors          > N  and  < N    wind pushing right or left
//
// The numbers at the bottom (PAR, HPK) were measured with the two test players in dev/sim.html: see the notes there.
import { HALF, laneX, mulberry, virtualPar } from './game.js';

export const WORLDS = [
  { key: 'beds', name: 'Vegetable Beds', pest: 'slug', pestName: 'Slurple', crowned: 'King Slurple', color: '#7cc04a' },
  { key: 'glass', name: 'The Greenhouse', pest: 'aphid', pestName: 'The Nibs', crowned: 'Queen Nib', color: '#3fb8a0' },
  { key: 'pond', name: 'Lily Pond', pest: 'weevil', pestName: 'Snoutle', crowned: 'Baron Snoutle', color: '#4f9fe6' },
  { key: 'hedge', name: 'Hedge Maze', pest: 'mole', pestName: 'Burrowby', crowned: 'Duke Burrowby', color: '#4f9a5a' },
  { key: 'roof', name: 'Moonlit Roof', pest: 'crow', pestName: 'Scrawk', crowned: 'Lord Scrawk', color: '#7a68c9' },
];
export const PER_WORLD = 8, DESIGNED = 40, GAP = 11.5;

export const PHRASES = {
  // small ones to gather (they add up behind and merge in chains)
  a1: 't . q', a2: 'q . t', a3: '. q .', a4: 't . t', a5: '. t q', a6: 'q t .', a7: 'h . t', a8: 't . h', a9: 'q . q', aA: 't q t', aB: 'q h t', aC: 't h q', aD: '. h .', aE: 'h q .', aF: '. q h',
  // small ones beside bigger ones and near misses
  e1: 'd q d', e2: 'd . h', e3: 'q . d', e4: 'n h .', e5: '. h n', e6: 'o q h', e7: 'h q o', e8: 'd h d', e9: 'n q n', eA: 'D h d',
  // merges
  m1: '. e .', m2: 'e . .', m3: '. . e', m4: 'h . e', m5: 'e . h', m6: 'q e h', d5: 'd e d', d6: 'e d .', d7: '. d e', d8: 'D e d',
  n1: 'n e .', n2: '. e n', n3: 'n . e', n4: 'e n n', n5: 'n e n', n6: 'n n e', n7: 'o e h', n8: 'h e o', n9: 'o n e', nA: 'e o n',
  // chains
  f1: 'q . ./. . q', f2: 'h . ./. . h', f3: 'q . ./. q ./. . h', f4: 't . t/. q ./t . t/. h .', f5: 'h . q/q . h', f6: 't q ./. t q/q . t', f7: 't . ./. t ./. . q/. h .',
  // bigger ones in the way
  d1: 'd . d', d2: '. d .', d3: 'd d .', d4: '. d d', d9: 'd . ./8: . d ./8: . . d',
  // shears
  y1: 'Y . .', y2: '. Y .', y3: '. . Y', y4: 'Y . Y', y5: 'Y Y .', y6: '. Y Y', y7: 'Y e Y', y8: 'q Y .', y9: '. Y q', yA: 'Y~ . .', yB: '. . Y~',
  yC: 'Y . ./8: . Y ./8: . . Y', yD: '. . Y/8: . Y ./8: Y . .', yE: 'Y Y ./8: . Y Y', yF: 'Y h Y', yG: 'Y~ h .', yH: '. h Y~', yI: 'Y Y ./8: Y . Y/8: . Y Y',
  // seed packets
  p1: '$ . .', p2: '. $ .', p3: '. . $', p4: '$ . $', p5: '$ $ $', p6: '$ . ./8: . $ ./8: . . $', p7: '$ Y $', p8: 'd $ d', p9: '$ h $', pA: '. . $/8: . $ ./8: $ . .',
  // compost gates: easy, then take-aways, then pairs that need working out
  g1: '+~.25 +~.5', g2: '+~.5 +~.25', g3: 'x2 +~.5', g4: '+~.5 x2', g5: '+~.5 -~.25', g6: '-~.25 +~.5', g7: '+~.25 +~.75 -~.25', g8: '-~.25 +~.25 +~.5', g9: '/2 +~.5', gA: '+~.5 /2',
  gB: 'x2 +~1.25', gC: '+~1.25 x2', gD: 'x3 +~1.5', gE: '+~1.75 x3', gF: '-~.25 /2', gG: '/2 -~.375', gH: '/2 -~.625', gI: '-~.75 /3', gJ: 'x2 +~.75 /2', gK: '/2 +~.75 x2',
  gL: '+~1.25 x2 +~.75', gM: 'x3 +~2.5 x2', gN: '+~1.75 x3 x2', gO: '-~.25 . /2', gQ: '/3 -~.625', gR: '-~.5 /2 -~.625', gS: 'x2 +~1.25 +~.75', gT: '+~2.5 x3', gU: '/2 -~.5 /3', gV: '-~.25 -~.375 /2',
  q1: '? x2 +~1.25', q2: '? +~1.25 x2', q3: '? x3 +~1.5 x2', q4: '? /2 -~.375', q5: '? -~.625 /2 -~.5', q6: '? +~.75 x2 /2', q7: '? +~.5 +~.75', q8: '? +~2.5 x3', q9: '? -~.25 +~.25',
  // watering cans
  w1: 'W', w2: 'd W d', w3: 'Y W Y',
  // hoppers
  v1: 'h~ . .', v2: '. e~ .', v3: '. . q~', v4: 'd~ . h', v5: 'h . d~', v6: 'd~ e d~', v7: 'q~ . q~/. h~ .', v8: '. d~ ./h . .', v9: 'h~ . d~', vA: 'd~ . e~',
  // ladybirds
  l1: '. L .', l2: 'L . d', l3: 'Y L Y', l4: 'd . L',
  // snails
  s1: '. @ .', s2: '@ . @', s3: 'h @ .', s4: '. @ h', s5: '@ e @', s6: '@ . ./8: . @ ./8: . . @', s7: 'q @ q', s8: '@ $ @', s9: '@ @ h', sA: 'h @ @',
  // five, four and two across
  c1: 't q h e d', c2: 'd e h q t', c3: 'd h d q d', c4: 'Y h Y q Y', c5: 'q Y $ Y h', c6: 'd q d h d', c7: 'n d e d n', c8: 'h Y q Y d', c9: '$ Y $ Y $', cA: 'd n e o D', cB: 'Y Y h Y Y', cC: 'h d n d q', cD: 't q t h t', cE: 'q n h o t',
  k1: 'h d q d', k2: 'd q d h', k3: 'Y h Y Y', k4: 'Y Y h Y', k5: 'q d d h', k6: 'n e d h', k7: 'd Y e n', k8: '$ Y Y $', k9: 't h q n',
  t1: 'h d', t2: 'd h', t3: 'q h', t4: 'Y h', t5: 'h Y', t6: 'n e', t7: 'e n',
  // bees
  b1: 'e^', b2: 'd . d/7: h^', b3: 'Y h^ Y', b4: 'd e^ d', b5: 'q^/8: h^', b6: 'd^ h .', b7: '. h d^', b8: 'd^/8: . h .', b9: 'h^ $ $',
  // lily ponds
  r1: '~ 2 110/h . ./. q .', r2: '~ 2 011/. . h/. q .', r3: '~ 3 101/h . q/h . $/$* . t', r4: '~ 3 101/t . h/$ . h/d . $', r5: '~ 2 010/. h ./. $ .',
  r6: '~ 3 110/q Y ./Y h ./. q Y', r7: '~ 3 10101/h . q . d/$ . $ . $/h . t . .', r8: '~ 3 011/. d h/. h d/. $ $', r9: '~ 2 110/q . ./. q ./~ 2 011/. h ./. . q',
  rA: '~ 3 011/. Y h/. q Y/. Y q', rB: '~ 3 10101/q . h . $/$ . h . Y/. . $ . .', rC: '~ 2 101/q . L/. . $', rD: '~ 4 110/+~.5 +~.25 ./h d ./. q ./Y q .', rE: '~ 2 011/. h~ ./. . q',
  rF: '~ 3 101/q* . h/h . Y/e . d', rG: '~ 4 10101/$ . h . q/. . q . ./Y . h . $/. . q . .', rH: '~ 2 010/. h ./. q ./~ 2 110/q . ./. h ./~ 2 011/. . q/. h .', rI: '~ 3 110/W/d h ./q d .',
  rJ: '~ 3 101/h . h*/Y . q/d . $', rK: '~ 2 01010/. h . q ./. q . $ .', rL: '~ 3 011/. @ h/. q ./. h @',
  // hedge mazes
  z1: '# 2 2/h q/q d', z2: '# 2 2/q h/d q', z3: '# 3 2/q* h/h $/e Y', z4: '# 3 2/h q*/Y h/$ e', z5: '# 3 3/$ h q/d q $/Y h d', z6: '# 3 3/h* $ h/q d Y/$ . d',
  z7: '# 3 2/+~.5 +~.25/h q/q Y', z8: '# 4 2/+~.25 +~.5/q h/Y q/$ h', z9: '# 3 3/q Y h/t $ q/d $ L', zA: '# 4 3/h* h $/$* Y q/q d Y/h $ d', zB: '# 4 2/h^/d q/Y h/$ q',
  zC: '# 3 2/-~.25 /2/h q/q Y', zD: '# 5 3/q h* t/Y q d/$ h Y/d q $/t h q', zE: '# 3 2/W/d h/$ q', zF: '# 4 3/+~.5* +~.75 /2/h $ q/q d Y/$* Y h', zG: '# 2 3/h Y d/q $ Y',
  // wind
  u1: '> 3/h . ./. . q/. h .', u2: '< 3/Y h Y/q . ./. Y h', u3: '> 2/d h d/q d .', u4: '< 2/. . h/Y Y q', u5: '> 4/q . ./Y Y ./. h d/d q .', u6: '< 4/. . q/. Y Y/d h ./. q d',
  u7: '> 2/+~.5 +~.25/. e .', u8: '< 3/c4/h~ . ./. . q', u9: '> 3/. h Y/Y q ./Y Y h', uA: '< 3/h Y ./. q Y/h Y Y', uB: '> 2/h^/d e d', uC: '< 2/W/Y h Y',
};

const LEVELS = [
  // ---- Vegetable Beds: merging, small ones that add up, bigger ones, compost gates, shears, the watering can, hoppers
  ['First Shoots', 'm1 p2 m1 a3 p4 aD m2 p2 a9 d2 p5 f2 a1 p2 m3 a3 p4 f3 aD m1 p5'],
  ['Little Ones', 'm1 a1 f1 p2 d2 aD e2 m2 a6 d1 f3 p4 e8 a8 m4 d3 f5 a2 m1 p5'],
  ['Compost Corner', 'm1 g1 a1 p2 g2 e8 f1 g3 aD d1 a6 g5 m3 p4 g7 f3 e2 g6 a9 p5 g4 aF m4 m1 p5'],
  ['Snip Snip', 'm1 y2 a1 p1 y4 aD g1 yF f1 y5 m3 p7 a6 y6 e8 g5 yC a9 y8 f3 y9 g7 m5 m1 p5'],
  ['Rain Dance', 'm1 w1 p2 y1 a1 g1 aD d1 f1 yF w1 p4 a6 g5 yD e8 w2 a9 f3 g7 y4 m3 p6 m1 p5'],
  ['Hop Along', 'm1 v1 l1 a1 d2 v3 g3 y4 aD f1 w1 v4 p6 a6 v5 g5 l2 v7 yF e8 v2 g7 f3 y5 v9 a9 m1 p5'],
  ['Five Abreast', 'c1 a1 c3 g7 p9 cD y4 f4 c4 w1 e8 c6 g8 v1 c5 l3 aD c2 yE g1 v4 cD a6 f1 c9 w2 c3 m1 m1 p5'],
  ['King Slurple', 'm1 g3 cD yF a1 w1 v4 f3 e8 gJ c4 l1 a6 v6 y5 f4 c3 w2 yC g7 m6 d1 v7 c6 p5 g5 aE m1 p5'],
  // ---- The Greenhouse: snails and slime, take-away and share gates, four across, sums to compare, near misses
  ['Slow Lane', 'm1 s1 a1 p1 s3 g1 s2 f1 aD s4 y4 a6 s7 w1 e8 s6 g7 m4 s9 v1 f3 s8 cD a9 sA l1 yF s5 g5 aE c3 s3 m1 m1 p5'],
  ['Take Away', 'm1 g5 a1 s1 g6 f1 g9 e8 gF aD yF gA a6 gG s3 w1 gH c3 g8 v4 gJ f3 gO s7 a9 gK m5 gV y4 g3 cD gQ p5 gR aE g7 m1 p5'],
  ['Four Square', 'k1 a1 yA k2 g3 s4 k3 f1 aD yG k4 w1 d1 k5 a6 yH gJ c4 k9 v6 yB f4 k1 s2 gF k2 e8 yC k3 g7 c3 a9 k4 gA m1 k7 m1 p5'],
  ['Sum Total', 'm1 gB a1 s1 gC f1 aD gD yF a6 gL c1 e8 w1 gJ v4 a9 gK k1 gF d1 gS s7 aE gB f3 gG c3 gC yE a2 gE cD gL k5 gH v7 gM aF m1 p5'],
  ['Look Alikes', 'm1 n1 a1 g3 e4 s3 n3 f1 e5 y4 n4 aD w1 e6 c1 a6 n6 gB e7 k1 e9 v4 n1 gJ a9 c7 s7 n5 f4 e4 yC k9 gF n3 cE aE k6 n4 l1 e6 m1 p5'],
  ['Steam', 'v1 w1 a1 n1 v4 w2 gB aD s2 v3 w1 k2 a6 v7 yG f3 w3 c3 v5 gF e4 n5 w1 a9 v8 s7 gL v9 yH k4 aE w2 e8 v2 gK f6 e6 w1 cD v6 gG a2 m1 p5'],
  ['Potting Shed', 'm1 s3 a1 gB k1 n5 aD w1 yI f3 gF c4 a6 v6 s9 gL e9 l3 k3 a9 gR v7 d9 w2 cA f4 aE gD yG s7 n4 a2 gK c7 v9 q1 k6 aF gU sA m1 p5'],
  ['Queen Nib', 'c1 gC a1 s5 n1 w2 aD k2 yI v6 gF f3 a6 cA sA gL n9 l1 a9 v9 k7 gR e8 w1 c7 f6 aE gM yG n5 s9 a2 gO v7 k4 q2 cC w3 aF f4 gB n6 m1 p5'],
  // ---- Lily Pond: lily pads over water; choose a line of pads and keep to it
  ['Stepping Out', 'm1 r1 a1 p2 r2 g3 f1 r5 aD y4 r1 w1 e8 r2 a6 m4 r6 g7 n1 r1 a9 v1 r5 f3 r2 cD aE r6 gB e4 r1 p5 k1 r2 a2 s3 m1 p5'],
  ['This Way or That', 'm1 r3 a1 g3 r4 f1 aD yF r3 w1 n5 r4 a6 c3 rC gB r3 v4 a9 r1 gF r4 k1 f3 r3 s7 aE r2 gL rC e8 r4 a2 m1 p5'],
  ['Narrow Pads', 'm1 r7 a1 p2 r5 g3 rB f1 aD r7 n1 rK w1 a6 r5 c4 rB gB r7 v1 a9 rK y4 r5 gJ rB k2 aE f4 r7 s3 rK gF m1 p5'],
  ['Pond Maths', 'rD m1 a1 gB r3 gC rD f1 aD gF r4 gD n5 a6 rD w1 gL r1 gG c1 a9 rD gS r2 v4 gK aE rD yE gU r3 f3 gB m1 p5'],
  ['Hop Skip', 'rE m1 a1 rA v1 r6 g3 aD rE n1 rA f1 v6 a6 r6 w1 rE yG rA c4 a9 gB r6 v7 rE k3 aE rA gF l3 r6 v9 a2 rE f4 m1 p5'],
  ['Drifting Pads', 'r9 m1 a1 rH g3 r9 f1 aD n5 rH w1 r9 a6 c1 gB rH v4 r9 a9 yI rH gF k1 r9 aE s7 m1 p5'],
  ['Snail Bay', 'rL m1 a1 rF s3 gB rI aD rJ n1 rL f1 a6 rG w1 rF c3 gF a9 rI s9 rJ v4 rL aE gL rG k2 rF yG a2 rI gS rJ n5 m1 p5'],
  ['Baron Snoutle', 'r7 gC a1 rF n5 rI w1 aD rG k1 r9 gF a6 rJ v6 rL f3 rD a9 cA rH gL rB s9 aE rA yI rK gR rE a2 n9 m1 p5'],
  // ---- Hedge Maze: corridors to choose between, and bees that carry Sprouts across
  ['Corridors', 'm1 z1 a1 p2 z2 g3 f1 aD z1 yF z3 w1 a6 n1 z2 c1 gB z4 a9 v1 z1 e8 gF z3 aE k1 f3 z2 s3 gL a2 z4 cD z1 n5 gJ aF z3 w2 z2 c4 a8 gG z4 yC m1 p5'],
  ['Bee Line', 'b1 m1 a1 z1 b2 g3 b4 aD f1 z2 b3 w1 a6 b5 n1 z3 b6 gB a9 b7 c3 z4 b8 yF aE b9 gF b1 k2 z1 a2 b4 v4 b2 gL z2 aF b3 s7 b5 f4 z3 a8 b6 n9 gS b7 w2 a1 z4 m1 p5'],
  ['Three Ways', 'm1 z5 a1 g3 z6 f1 aD z9 n5 zG w1 a6 z5 c1 gB z6 b1 a9 z9 yI zG gF k1 aE z5 v6 z6 gL b4 a2 z9 f3 zG s9 gS aF z5 n9 z6 w2 b3 a8 m1 p5'],
  ['Hedge Funds', 'z7 m1 a1 gB z8 gC zC f1 aD gD zF n1 gF a6 z7 w1 gL z8 c3 a9 gJ zC b1 gG zF aE k2 gN z7 v4 gK a2 z8 gS zC f4 b4 aF gR zF s7 gT m1 p5'],
  ['Buzz Cut', 'b3 yI a1 b1 z3 yG b4 aD cB b2 g3 zB a6 yC b5 f1 y7 b6 a9 z4 n5 yE b7 w3 aE b8 c4 gB zB b9 a2 yH k3 b1 gF z3 aF yA b4 v6 yI b2 a8 gL zB b3 f3 cB a1 m1 p5'],
  ['The Long Maze', 'zD m1 a1 zA g3 zB f1 aD zD n1 zF w1 a6 zA c1 gB zD b1 a9 zE yI zA gF aE k1 zD v6 zB gL a2 zF b4 zD m1 p5'],
  ['Topiary', 'c1 z8 a1 b4 gC zA n5 aD zD w2 k2 zF a6 yI b2 gF z6 v9 a9 cA zB gL s9 z9 aE f3 b7 zC n9 gR a2 zE l3 zD k7 w3 aF zA c7 gT b3 zG a8 vA m1 p5'],
  ['Duke Burrowby', 'zD gC a1 b4 cA zA n9 w3 aD zF k7 yI zB gL a6 b2 f3 zE v9 gR a9 zD s9 c7 zA b3 aE gT z6 n5 l3 zF a2 w2 gU zD k3 b7 aF zB f6 q3 m1 p5'],
  // ---- Moonlit Roof: wind, and moon gates whose labels open late
  ['Night Breeze', 'm1 u1 a1 p2 u2 g3 f1 aD u3 w1 u4 n1 a6 gB u1 c1 u7 yF a9 u2 gF k1 u3 v1 aE u5 gL b1 u4 f3 a2 u6 s3 gS u1 z1 aF u7 n5 w2 u2 c4 a8 gR u3 cD u5 gD z2 a1 u4 k2 m1 p5'],
  ['Moon Gates', 'm1 q1 a1 u1 q2 f1 aD q7 n1 q4 w1 a6 q3 c3 u3 q6 b1 a9 q5 k1 q8 v4 u2 aE q1 z3 q2 yI a2 q7 f3 q4 s7 q3 u5 aF n9 q6 w2 q5 c7 a8 q8 z4 q1 cD u4 q2 a1 b4 q7 k6 q4 e8 aD q3 u6 q6 f4 q5 a6 n5 q8 e6 m1 p5'],
  ['Weathervanes', 'u9 m1 a1 uA g3 uB f1 aD u8 n5 uC w1 a6 u9 c1 q1 uA b2 a9 u5 yI uB gF k2 aE u8 v6 uC q3 u6 a2 z5 u9 f3 uA s9 gS aF uB n9 u8 w3 uC a8 c7 q5 u9 d9 m1 p5'],
  ['Skylights', 'r3 u1 a1 q1 r7 m1 uA gC aD rF n5 u3 q4 a6 rD w1 u9 rI c3 a9 q2 rJ b1 u5 gF aE rB k1 uB q6 r9 a2 v6 u2 rG f3 gS aF rH u8 n9 q3 rL a8 s9 u4 m1 p5'],
  ['Chimney Pots', 'zD u9 a1 q2 b4 cA uA zA aD gL n9 u5 q5 w3 a6 zF k7 uB yI b2 a9 q3 zB u8 f3 gR aE zE v9 u6 s9 q6 a2 zD c7 uC b3 gT aF z6 u1 n5 q8 l3 a8 zF u3 w2 m1 p5'],
  ['Night Garden', 'r7 uA a1 q3 zD b4 cA aD u9 rF gL n9 q5 a6 zA w3 u5 rG k7 a9 uB q2 zF yI b2 aE rI u8 gR zB f3 a2 q8 rJ v9 u6 zE aF s9 q6 r9 c7 uC a8 gT m1 p5'],
  ['The Last Trellis', 'c1 uB a1 q3 rF zD b4 aD gL cA u9 n9 q5 a6 rI zA w3 k7 uA a9 rG q2 zF yI u5 aE b2 gR rJ zB f3 a2 u8 q8 r7 v9 zE aF s9 u6 q6 rL c7 a8 zD gT uC m1 p5'],
  ['Lord Scrawk', 'cA uB a1 q3 rG zD b4 aD gL c7 u9 n9 q5 a6 rF zA w3 k7 uA a9 rI q2 zF yI u5 aE b2 gR rJ zB f3 a2 u8 q8 rB v9 zE aF s9 u6 q6 rL cB a8 zD gT uC b3 m1 p5'],
];

/* ------------------------------------------------------------------ reading the level text ---------------------- */
const SP = { e: 1, h: .5, q: .25, t: .125, d: 2, D: 4, o: 1.5, n: 'n' };
function cell(tok, x, x0, x1, ri) {
  const ph = (ri * 2.399) % 6.283;
  let par = false; if (tok.length > 1 && tok.endsWith('*')) { par = true; tok = tok.slice(0, -1); }
  let m, th = null;
  if (tok === '.') return null;
  if (tok === '$') th = [-1.7, 0, 1.7].map(dz => ({ k: 'pk', x, dz }));
  else if (tok === 'L') th = { k: 'lady', x };
  else if (tok === 'Y') th = { k: 'sh', x };
  else if (tok === 'Y~') th = { k: 'sh', x, mv: { a: 1.0, w: 1.9, ph } };
  else if (tok === 'W') th = { k: 'can', x: 0, mv: { a: 2.3, w: 1.25, ph } };
  else if (tok === '@') th = { k: 'snail', x, hw: Math.min(1.05, (x1 - x0) / 2 - .04) };
  else if ((m = /^([ehqtdDon]|\d+)([~^]?)$/.exec(tok))) {
    th = { k: 'sp', x }; if (SP[m[1]] != null) th.f = SP[m[1]]; else th.abs = +m[1];
    if (m[2] === '~') th.mv = { a: 1.0, w: 2.1, ph }; else if (m[2] === '^') { th.x = 0; th.bee = true; th.mv = { a: 2.4, w: 1.35, ph }; }
  } else if ((m = /^([+\-x\/])(~?)(\d*\.?\d+)$/.exec(tok))) { th = { gate: true, x, x0, x1, op: m[1] }; if (m[2]) th.f = +m[3]; else th.abs = +m[3]; }
  else throw new Error('bad cell "' + tok + '"');
  if (par) (Array.isArray(th) ? th[0] : th).par = true;
  return th;
}
function expand(text, out = []) {
  const re = /\[([^\]]+)\]|(\S+)/g; let m;
  while ((m = re.exec(text))) {
    const src = m[1] != null ? m[1] : PHRASES[m[2]];
    if (src == null) throw new Error('no phrase "' + m[2] + '"');
    for (let line of src.split(/\/(?!\d+\*?(?:\s|$|\/))/)) { line = line.trim(); if (PHRASES[line]) expand(line, out); else if (line) out.push(line); }
  }
  return out;
}
export function build(text) {
  const rows = [], zones = []; let d = 14, open = [];
  for (let line of expand(text)) {
    let m;
    if ((m = /^([~#<>])\s+(\d+)\s*(\S*)$/.exec(line))) {
      const n = +m[2]; let z;
      if (m[1] === '~') { const mask = m[3], w = 2 * HALF / mask.length, cors = []; for (let i = 0; i < mask.length; i++) if (mask[i] === '1') { const a = -HALF + i * w; if (cors.length && Math.abs(cors[cors.length - 1][1] - a) < 1e-6) cors[cors.length - 1][1] = a + w; else cors.push([a, a + w]); } z = { k: 'water', cors, lanes: mask.length, mask }; }
      else if (m[1] === '#') { const k = +m[3] || 2, w = 2 * HALF / k, cors = []; for (let i = 0; i < k; i++) cors.push([-HALF + i * w, -HALF + (i + 1) * w]); z = { k: 'hedge', cors }; }
      else z = { k: 'wind', dir: m[1] === '>' ? 1 : -1 };
      z.left = n; z.d = -1; open.push(z); zones.push(z); continue;
    }
    let gap = GAP, late = false;
    if ((m = /^(\d+(?:\.\d+)?):\s*(.*)$/.exec(line))) { gap = +m[1]; line = m[2]; }
    if (line[0] === '?') { late = true; line = line.slice(1).trim(); }
    d += gap; const toks = line.split(/\s+/), n = toks.length, ri = rows.length, things = [], gates = [];
    toks.forEach((t, i) => {
      const w = 2 * HALF / n, x = laneX(i, n), th = cell(t, x, -HALF + i * w, -HALF + (i + 1) * w, ri);
      if (!th) { gates.push({ x, x0: -HALF + i * w, x1: -HALF + (i + 1) * w, op: null }); return; }
      if (Array.isArray(th)) things.push(...th); else if (th.gate) { delete th.gate; gates.push(th); } else things.push(th);
      if (th.k === 'snail') zones.push({ k: 'slime', d: d - 13, d1: d - .4, x, hw: th.hw });
    });
    if (gates.some(g => g.op)) things.push({ k: 'gate', cells: gates, late });
    rows.push({ d, late, things });
    for (const z of open) { if (z.d < 0) z.d = d - (z.k === 'wind' ? 7 : 5.5); if (--z.left <= 0) z.d1 = d + (z.k === 'wind' ? 4 : 3.6); }
    open = open.filter(z => z.left > 0);
  }
  for (const z of open) z.d1 = d + 3.6;
  zones.sort((a, b) => a.d - b.d);
  return { rows, zones, len: d + 20 };
}

/* ------------------------------------------------------------------ measured numbers ---------------------------- */
// PAR: the power the careful test player brings to the gate (no boosts). HPK: the Pest's toughness as a share of PAR,
// set so that the ordinary test player wins about nine times in ten in the Vegetable Beds and about half the time on
// the Moonlit Roof. The top of the trellis is at TOPK times PAR in damage: a near-perfect run and three good throws.
export const TOPK = 3.6;
const PAR = [522, 2856, 6182, 1927, 4116, 13144, 80964, 572048, 56457, 27860, 309969, 41623153, 317388255, 57804832, 12798208, 1720027154, 4382998, 4005442, 2478998, 60992919, 14926920, 34340864, 940773426, 86679455, 2604600126, 177572172872, 3262125115, 2025848832, 2856923278, 7561011905, 15221820947, 1394575348, 1661026846393, 39717035892736, 37851003475612, 2937091164791, 23336247228553, 77323093775, 5813130424229, 1988381356626];
const HPK = [0.3, 0.531, 1.1, 0.668, 0.498, 1.1, 0.699, 0.165, 1.1, 0.23, 0.11, 0.269, 0.058, 0.3, 0.283, 0.07, 1.1, 1.1, 1.1, 0.982, 1.1, 1.1, 1.026, 1.031, 0.387, 0.277, 0.047, 0.256, 0.272, 0.05, 0.03, 0.207, 0.128, 0.03, 0.03, 0.17, 0.03, 0.14, 0.248, 0.078];

const NAMES_END = ['Wild Rows', 'Tangle', 'Overgrowth', 'Bramble Run', 'Seed Storm', 'Night Bloom', 'Deep Roots', 'Green Tide'];
const POOLS = [
  'a1 a2 a3 a5 a6 a7 a8 a9 aA aB aC aD aE aF a1 a2 a6 aD e1 e2 e3 e4 e5 e6 e7 e8 e9 eA f6 f7 m4 m5 m6 m1 m2 m3 mz ms mh mq f1 f2 f3 f4 f5 f7 d5 d6 d7 d8 dB y7 y8 y9 yF yG yH p9 g3 g4 g7 g8 gB gC gD gE gJ gK gL gM gN gS gT w1 w2 v1 v2 v3 v4 v5 v6 v7 v9 vA n1 n2 n3 n5 n7 n8 n9 nA c1 c2 c3 c4 c6 c7 c8 cA cB cC k1 k2 k3 k4 k5 k6 k7 t1 t2 t6 b1 b3 b4 b5 b9 s3 s4 s5 s9 sA q1 q2 q3 q7 q8',
  'd1 d3 d4 d9 y4 y5 y6 yC yD yE yI p4 p5 p6 pA c9 k8 gF gG gH gI gO gQ gR gU gV q4 q5 l1 l3 s2 s6 s8 w3 b2 b8',
  'r3 r4 r6 r7 r9 rA rB rD rF rG rH rI rJ rK rL rE', 'z3 z4 z5 z6 z8 z9 zA zB zD zE zF zG zC', 'u1 u2 u5 u6 u8 u9 uA uB uC u3 u4 u7',
].map(s => s.split(' ').filter(k => PHRASES[k]));
function endlessText(i) {
  const r = mulberry(4242 + i * 97), n = 26 + Math.min(14, (i - DESIGNED) >> 1), w = i % 5, out = ['m1'];
  const pick = a => a[r() * a.length | 0];
  for (let k = 0; k < n; k++) {
    const q = r();
    if (q < .5) out.push(pick(POOLS[0])); else if (q < .68) out.push(pick(POOLS[1]));
    else if (q < .8) out.push(pick(POOLS[2 + (w === 2 || r() < .3 ? 0 : w === 3 ? 1 : 2)])); else if (q < .9) out.push(pick(POOLS[3])); else out.push(pick(POOLS[4]));
  }
  out.push('m1', 'p5'); return out.join(' ');
}

const cache = new Map();
export function level(i) {
  i = Math.max(0, i | 0); if (cache.has(i)) return cache.get(i);
  const endless = i >= DESIGNED, world = endless ? i % 5 : Math.floor(i / PER_WORLD), W = WORLDS[world];
  const src = endless ? [NAMES_END[i % NAMES_END.length] + ' ' + (i - DESIGNED + 1), endlessText(i)] : LEVELS[i];
  const b = build(src[1]), hard = Math.min(i, 60);
  const lv = { index: i, name: src[0], world, worldKey: W.key, endless, start: 2, speed: +(7.6 + .062 * Math.min(hard, 44)).toFixed(2), rows: b.rows, zones: b.zones, len: b.len, tutor: i === 0 };
  const crowned = endless ? i % 4 === 3 : i % PER_WORLD === PER_WORLD - 1;
  lv.par = PAR[i] || virtualPar(lv);
  const hpk = HPK[i] != null ? HPK[i] : endless ? .5 : .1 + .01 * i;
  const nice = v => { if (v < 20) return Math.max(2, Math.round(v)); const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
  lv.pest = { kind: W.pest, name: crowned ? W.crowned : W.pestName, crowned, hp: nice(lv.par * hpk), sp: +(.72 + .011 * hard + (crowned ? .18 : 0)).toFixed(3), seed: 11 + i * 13, bounty: (crowned ? 14 : 6) + world * 3 };
  lv.top = Math.round(lv.par * TOPK); lv.rungPay = 1 + (world >> 1);
  cache.set(i, lv); return lv;
}
export const speedOf = i => level(i).speed;

/* ------------------------------------------------------------------ things to buy with seed packets ------------- */
export const UPGRADES = [
  { key: 'roots', name: 'Strong Roots', max: 8, cost: l => Math.round(50 * Math.pow(1.55, l)), value: l => 1 + .06 * l, show: l => '+' + 6 * l + '%' },
  { key: 'aim', name: 'Keen Eye', max: 5, cost: l => Math.round(70 * Math.pow(1.6, l)), value: l => 1 + .1 * l, show: l => '+' + 10 * l + '%' },
  { key: 'lady', name: 'Ladybird Friend', max: 2, cost: l => 220 + 380 * l, value: l => l, show: l => '' + l },
  { key: 'pouch', name: 'Seed Pouch', max: 6, cost: l => Math.round(60 * Math.pow(1.6, l)), value: l => 1 + .15 * l, show: l => '+' + 15 * l + '%' },
];
// c: the clay (base, dark, light). The first is free; a price of 0 with prize: true is won at the top of a trellis.
export const POTS = [
  { key: 'clay', name: 'Terracotta', c: ['#d9744a', '#b3552f', '#f0a27c'], price: 0 },
  { key: 'sky', name: 'Sky Glaze', c: ['#4f9fe6', '#3577bd', '#9fd0f7'], price: 120 },
  { key: 'mint', name: 'Mint Glaze', c: ['#5ccfa5', '#36a57e', '#aaf0d2'], price: 160 },
  { key: 'butter', name: 'Butter', c: ['#f6cf4f', '#d4a42a', '#fff0a8'], price: 220 },
  { key: 'plum', name: 'Plum', c: ['#9a62c4', '#73409c', '#cfa8ec'], price: 300 },
  { key: 'snow', name: 'Porcelain', c: ['#f4efe6', '#c9c0b4', '#ffffff'], price: 420 },
  { key: 'rose', name: 'Rosy', c: ['#f27aa5', '#c9507d', '#ffc0d6'], prize: true },
  { key: 'moss', name: 'Mossy', c: ['#8fb84a', '#688c2e', '#c4e287'], prize: true },
  { key: 'night', name: 'Midnight', c: ['#3f4a8c', '#2b3366', '#7f8ed0'], prize: true },
  { key: 'coral', name: 'Coral', c: ['#ff8a6b', '#d9603f', '#ffc2ae'], prize: true },
  { key: 'gold', name: 'Golden', c: ['#f5c542', '#d1951a', '#fff0a0'], prize: true },
];
export const BLOOMS = [
  { key: 'pink', name: 'Pink', c: ['#ff6fa3', '#d9457f', '#ffc0d6'], price: 0 },
  { key: 'sun', name: 'Sunny', c: ['#ffc533', '#e39a12', '#fff0a0'], price: 120 },
  { key: 'lilac', name: 'Lilac', c: ['#b58cf0', '#8a5fd0', '#e2d0ff'], price: 160 },
  { key: 'coral', name: 'Coral', c: ['#ff7a55', '#dd5230', '#ffc2ae'], price: 220 },
  { key: 'sky', name: 'Bluebell', c: ['#5aa8f2', '#3a80cf', '#bfe0ff'], price: 300 },
  { key: 'snow', name: 'Snowdrop', c: ['#fbf6ee', '#d8cfc2', '#ffffff'], price: 420 },
  { key: 'ruby', name: 'Ruby', c: ['#e8364a', '#b81f38', '#ff9aa0'], prize: true },
  { key: 'mint', name: 'Minty', c: ['#5fdcb0', '#36b088', '#c0f8e0'], prize: true },
  { key: 'tang', name: 'Tangerine', c: ['#ff9a2a', '#e07010', '#ffd49a'], prize: true },
  { key: 'violet', name: 'Violet', c: ['#7a5ae0', '#5638b8', '#c0b0ff'], prize: true },
  { key: 'gold', name: 'Golden', c: ['#f8d040', '#d8a018', '#fff4b0'], prize: true },
];
// The order in which trellis tops hand out the prize pots and flowers (one for every fourth level topped).
export const PRIZES = ['p:rose', 'b:ruby', 'p:moss', 'b:mint', 'p:night', 'b:tang', 'p:coral', 'b:violet', 'p:gold', 'b:gold'];
