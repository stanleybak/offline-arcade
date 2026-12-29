'use strict';
// Everything the game sells, grows and builds. Times are in seconds.
// ART holds the pictures: the art files that load after this one add ART[type]={variants, sprite(variant), dyn(g,e,t,now)}.
var ART=window.ART||{};
const GOODS={
 wheat:{e:'🌾',n:'Wheat',v:2},corn:{e:'🌽',n:'Corn',v:4},carrot:{e:'🥕',n:'Carrots',v:7},strawberry:{e:'🍓',n:'Strawberries',v:12},
 tomato:{e:'🍅',n:'Tomatoes',v:15},potato:{e:'🥔',n:'Potatoes',v:18},pumpkin:{e:'🎃',n:'Pumpkins',v:28},
 chickfeed:{e:'🥣',b:'🐔',n:'Chicken feed',v:3,feed:1},cowfeed:{e:'🥣',b:'🐄',n:'Cow feed',v:5,feed:1},sheepfeed:{e:'🥣',b:'🐑',n:'Sheep feed',v:5,feed:1},
 egg:{e:'🥚',n:'Eggs',v:10},milk:{e:'🥛',n:'Milk',v:18},wool:{e:'🧶',n:'Wool',v:26},honey:{e:'🍯',n:'Honey',v:36},
 bread:{e:'🍞',n:'Bread',v:12},cookie:{e:'🍪',n:'Cookies',v:28},cake:{e:'🍰',n:'Cake',v:110},pancakes:{e:'🥞',n:'Pancakes',v:105},pie:{e:'🥧',n:'Pumpkin pie',v:105},
 butter:{e:'🧈',n:'Butter',v:55},cheese:{e:'🧀',n:'Cheese',v:80},icecream:{e:'🍨',n:'Ice cream',v:62},
 popcorn:{e:'🍿',n:'Popcorn',v:20},salad:{e:'🥗',n:'Salad',v:62},fries:{e:'🍟',n:'Fries',v:75},burger:{e:'🍔',n:'Burger',v:160},pizza:{e:'🍕',n:'Pizza',v:165},
 socks:{e:'🧦',n:'Socks',v:40},scarf:{e:'🧣',n:'Scarf',v:78},gloves:{e:'🧤',n:'Gloves',v:120}
};
const CROPS={wheat:{t:20,cost:0,xp:1,lvl:1},corn:{t:45,cost:2,xp:2,lvl:2},carrot:{t:90,cost:3,xp:4,lvl:3},strawberry:{t:180,cost:4,xp:8,lvl:4},
 tomato:{t:240,cost:5,xp:10,lvl:6},potato:{t:300,cost:6,xp:13,lvl:7},pumpkin:{t:480,cost:8,xp:20,lvl:9}};
const B={
 hall:{n:'Town hall',w:3,h:3,kind:'hall'},
 barn:{n:'Barn',w:3,h:3,kind:'barn'},
 market:{n:'Order stall',w:2,h:2,kind:'market'},
 field:{n:'Field',w:2,h:2,kind:'field',cat:'farm',cost:10,lvl:1,flat:1,repeat:1,rm:1,info:'Grows crops'},
 bakery:{n:'Bakery',w:3,h:2,kind:'shop',cat:'farm',cost:50,lvl:1,max:1,rec:[
  {g:'bread',in:{wheat:3},t:25},{g:'cookie',in:{wheat:2,egg:1},t:60,lvl:3},{g:'cake',in:{wheat:2,egg:2,milk:1,strawberry:2},t:150,lvl:5},
  {g:'pancakes',in:{wheat:2,egg:1,milk:1,honey:1},t:150,lvl:7},{g:'pie',in:{wheat:2,pumpkin:2,egg:1},t:180,lvl:9}]},
 mill:{n:'Feed mill',w:2,h:2,kind:'shop',cat:'farm',cost:120,lvl:2,need:10,max:1,rec:[
  {g:'chickfeed',in:{wheat:2,corn:1},t:20,out:3},{g:'cowfeed',in:{corn:2,carrot:1},t:40,out:3,lvl:5},{g:'sheepfeed',in:{carrot:2,wheat:1},t:60,out:3,lvl:8}]},
 coop:{n:'Chicken yard',w:3,h:2,kind:'pen',cat:'farm',cost:150,lvl:3,need:15,max:2,animal:'🐔',feed:'chickfeed',out:'egg',t:50,slots:4},
 pasture:{n:'Cow pasture',w:3,h:3,kind:'pen',cat:'farm',cost:350,lvl:5,need:25,max:2,animal:'🐄',feed:'cowfeed',out:'milk',t:100,slots:4},
 dairy:{n:'Dairy',w:3,h:2,kind:'shop',cat:'farm',cost:400,lvl:5,need:30,max:1,rec:[
  {g:'butter',in:{milk:2},t:60},{g:'cheese',in:{milk:3},t:90,lvl:6},{g:'icecream',in:{milk:1,strawberry:2},t:90,lvl:6}]},
 diner:{n:'Diner',w:3,h:2,kind:'shop',cat:'farm',cost:700,lvl:6,need:50,max:1,rec:[
  {g:'popcorn',in:{corn:3},t:30},{g:'salad',in:{carrot:2,tomato:2},t:60},{g:'fries',in:{potato:3},t:60,lvl:7},
  {g:'burger',in:{bread:1,cheese:1,tomato:1},t:120,lvl:7},{g:'pizza',in:{wheat:2,tomato:2,cheese:1},t:120,lvl:8}]},
 apiary:{n:'Bee yard',w:2,h:2,kind:'pen',cat:'farm',cost:600,lvl:7,need:45,max:2,animal:'🐝',feed:null,out:'honey',t:300,slots:3},
 fold:{n:'Sheep fold',w:3,h:3,kind:'pen',cat:'farm',cost:800,lvl:8,need:60,max:2,animal:'🐑',feed:'sheepfeed',out:'wool',t:150,slots:4},
 loom:{n:'Weaving shed',w:2,h:2,kind:'shop',cat:'farm',cost:900,lvl:8,need:70,max:1,rec:[
  {g:'socks',in:{wool:1},t:60},{g:'scarf',in:{wool:2},t:90},{g:'gloves',in:{wool:3},t:120,lvl:9}]},
 cottage:{n:'Cottage',w:2,h:2,kind:'house',cat:'town',cost:40,lvl:1,pop:5},
 townhouse:{n:'Townhouse',w:2,h:2,kind:'house',cat:'town',cost:220,lvl:4,pop:12},
 villa:{n:'Villa',w:3,h:2,kind:'house',cat:'town',cost:700,lvl:8,pop:24},
 park:{n:'Park',w:3,h:3,kind:'civic',cat:'town',cost:180,lvl:3,cap:15},
 school:{n:'School',w:3,h:2,kind:'civic',cat:'town',cost:450,lvl:5,cap:25,max:1},
 clinic:{n:'Clinic',w:3,h:2,kind:'civic',cat:'town',cost:800,lvl:7,cap:30,max:1},
 library:{n:'Library',w:3,h:2,kind:'civic',cat:'town',cost:1300,lvl:9,cap:40,max:1},
 dig:{n:'Dig site',w:3,h:2,kind:'mini',cat:'town',cost:300,lvl:4,max:1,info:'Dig for treasure'},
 puzzle:{n:'Puzzle hut',w:2,h:2,kind:'mini',cat:'town',cost:200,lvl:3,max:1,info:'Play a puzzle'},
 path:{n:'Road',w:1,h:1,kind:'decor',cat:'decor',cost:2,lvl:1,flat:1,repeat:1,rm:1,info:'Drag to lay · bridges water'},
 tree:{n:'Apple tree',w:1,h:1,kind:'decor',cat:'decor',cost:15,lvl:1,repeat:1,rm:1},
 pine:{n:'Pine',w:1,h:1,kind:'decor',cat:'decor',cost:15,lvl:2,repeat:1,rm:1},
 flowers:{n:'Flower bed',w:1,h:1,kind:'decor',cat:'decor',cost:10,lvl:1,repeat:1,rm:1},
 bench:{n:'Bench',w:1,h:1,kind:'decor',cat:'decor',cost:20,lvl:2,repeat:1,rm:1},
 lamp:{n:'Street lamp',w:1,h:1,kind:'decor',cat:'decor',cost:25,lvl:3,repeat:1,rm:1},
 fountain:{n:'Fountain',w:2,h:2,kind:'decor',cat:'decor',cost:150,lvl:4,repeat:1,rm:1},
 pond:{n:'Duck pond',w:2,h:2,kind:'decor',cat:'decor',cost:120,lvl:5,repeat:1,rm:1}
};
const FOLK=[['👩‍🌾','Ada'],['👨‍🍳','Bram'],['👵','Cleo'],['🧑‍🏫','Dov'],['👩‍🔧','Esme'],['🧔','Finn'],['👩‍⚕️','Greta'],['👴','Hugo'],['🧑‍🎨','Ines'],['👨‍🚒','Jonas'],['👩‍🎤','Kiri'],['🧑‍🚀','Lou']];
const GOALS=[
 {t:'Plant 4 fields of wheat',h:['plant','wheat'],n:4,k:s=>s.planted,r:20},
 {t:'Harvest 4 fields',h:['harvest'],n:4,k:s=>s.harvested,r:20},
 {t:'Build a Bakery',h:['build','bakery'],n:1,k:s=>s.built.bakery|0,r:30},
 {t:'Bake 2 loaves of bread',h:['make','bread'],n:2,k:s=>s.made.bread|0,r:30},
 {t:'Deliver an order',h:['deliver'],n:1,k:s=>s.delivered,r:40},
 {t:'Build 2 cottages',h:['build','cottage'],n:2,k:s=>s.built.cottage|0,r:40},
 {t:'Reach level 3',h:['deliver'],n:3,k:(s,S)=>S.lvl,r:50},
 {t:'Build a Feed mill',h:['build','mill'],n:1,k:s=>s.built.mill|0,r:50},
 {t:'Build a Chicken yard',h:['build','coop'],n:1,k:s=>s.built.coop|0,r:60},
 {t:'Collect 4 eggs',h:['pen','coop'],n:4,k:s=>s.made.egg|0,r:60},
 {t:'Bake 3 batches of cookies',h:['make','cookie'],n:3,k:s=>s.made.cookie|0,r:80},
 {t:'Deliver 6 orders',h:['deliver'],n:6,k:s=>s.delivered,r:80},
 {t:'Build a Park',h:['build','park'],n:1,k:s=>s.built.park|0,r:80},
 {t:'Buy a new plot of land',h:['land'],n:1,k:s=>s.land,r:120},
 {t:'Build a Dairy',h:['build','dairy'],n:1,k:s=>s.built.dairy|0,r:150},
 {t:'Make 2 cheeses',h:['make','cheese'],n:2,k:s=>s.made.cheese|0,r:150},
 {t:'Grow the town to 60 people',h:['pop'],n:60,k:(s,S,p)=>p,r:200},
 {t:'Deliver 25 orders',h:['deliver'],n:25,k:s=>s.delivered,r:250},
 {t:'Build a Diner',h:['build','diner'],n:1,k:s=>s.built.diner|0,r:300},
 {t:'Clear 3 plots of land',h:['land'],n:3,k:s=>s.land,r:300},
 {t:'Knit 3 scarves',h:['make','scarf'],n:3,k:s=>s.made.scarf|0,r:500},
 {t:'Grow the town to 150 people',h:['pop'],n:150,k:(s,S,p)=>p,r:800}
];
