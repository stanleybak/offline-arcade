'use strict';
const KEY='appletown.save.v1',MAP=48,CH=8;
const $=id=>document.getElementById(id),now=()=>Date.now(),rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
const fmt=s=>{s=Math.max(0,Math.ceil(s));const m=s/60|0;return m?m+'m'+(s%60?' '+s%60+'s':''):s+'s'};
// Drawn icons (K.ICONS) in the page: ico('wheat') is <i class="ic i-wheat">, and emo() swaps every emoji that has a drawn icon for it.
// Without the toolkit both fall back to the emoji.
const ICN=typeof K!=='undefined'&&K&&K.iconCanvas&&K.EMO?K:null,UIE={coin:'🪙',house:'🏠',crate:'📦',hammer:'🔨',clipboard:'📋',star:'⭐',target:'🎯',trophy:'🏆',tick:'✅',clock:'⏱',trash:'🗑',feed:'🥣'};
const ico=k=>ICN&&ICN.iconCanvas(k)?`<i class="ic i-${k}"></i>`:GOODS[k]?`<span class="ic">${GOODS[k].e}${GOODS[k].b?`<sub>${GOODS[k].b}</sub>`:''}</span>`:UIE[k]||'';
let EMORE=null;
function emo(h){if(!ICN)return h;if(!EMORE){for(const k in GOODS)if(!GOODS[k].b&&ICN.iconCanvas(k))ICN.EMO[GOODS[k].e]=k;FOLK.forEach((f,i)=>{if(ICN.iconCanvas('face'+i))ICN.EMO[f[0]]='face'+i});
    EMORE=new RegExp('(?:'+Object.keys(ICN.EMO).sort((a,b)=>b.length-a.length).map(e=>e.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\\uFE0F?','g')}
  return String(h).replace(EMORE,m=>{const k=ICN.EMO[m]||ICN.EMO[m.replace(/\uFE0F$/,'')];return k?`<i class="ic i-${k}"></i>`:m})}
if(ICN)try{let css='.ic{display:inline-block;width:1.25em;height:1.25em;vertical-align:-.28em;background:center/contain no-repeat;font-style:normal}.ic.dim{opacity:.35;filter:grayscale(1)}';
  for(const n of ICN.ICONS)css+=`.i-${n}{background-image:url(${ICN.iconURL(n)})}`;const st=document.createElement('style');st.textContent=css;document.head.appendChild(st)}catch(e){}
else for(const el of document.querySelectorAll('i.ic[data-e]'))el.textContent=el.dataset.e;
let S=null,E=new Map(),occ=new Int32Array(MAP*MAP),paused=true;
let cam={x:0,y:752,z:1},ghost=null,moveMode=false,tool=null,selField=null,sheet=null,buildTab='farm',pressing=false,lastSave=0;
let floats=[],sparks=[],conf=[];
// Extension points. A side activity registers MINI[type]={open(ent), bubble(ent)} for a building of kind 'mini';
// LIFE holds {update(dt), sprites(v,out)} objects whose sprites are depth-sorted with the buildings. Saved data lives in S.mini[name].
const MINI={},LIFE=[];

// ---------- the angled map ----------
// A point at tile (tx,ty) and height z px is at map pixel X=(tx-ty)*32, Y=(tx+ty)*16-z: +x runs down-right, +y down-left.
var ISO={TW:64,TH:32,toScreen:(tx,ty,z)=>({x:(tx-ty)*32,y:(tx+ty)*16-(z||0)}),toTile:(X,Y)=>{const tx=Y/32+X/64,ty=Y/32-X/64;return{tx,ty,x:tx,y:ty}}};
// The river: a band two or three tiles wide that crosses the whole map just south of the first clearing, with gentle bends.
const rivTop=x=>Math.round(34+1.2*Math.sin(x*.17+.4)),rivW=x=>Math.sin(x*.31+1.3)>-.35?3:2,RIV_TOP=Int8Array.from({length:MAP},(_,x)=>rivTop(x)),RIV_W=Int8Array.from({length:MAP},(_,x)=>rivW(x));
function isWater(tx,ty){tx=Math.floor(tx);ty=Math.floor(ty);const t=tx>=0&&tx<MAP?RIV_TOP[tx]:rivTop(tx);return ty>=t&&ty<t+(tx>=0&&tx<MAP?RIV_W[tx]:rivW(tx))}
function isRoad(tx,ty){tx=Math.floor(tx);ty=Math.floor(ty);if(!S||tx<0||ty<0||tx>=MAP||ty>=MAP)return false;const e=E.get(occ[ty*MAP+tx]);return!!e&&e.type==='path'}
function landChanged(){const L=typeof LAND!=='undefined'&&LAND;if(L&&L.invalidate)try{L.invalidate()}catch(e){}}
const BRIDGE_X=22;let moved=[],dry={sold:0,coins:0,plots:0};
function openMini(html){$('miniIn').style.maxWidth='';$('miniIn').innerHTML=emo(html);$('mini').classList.add('show');return $('miniIn')}
function closeMini(){$('mini').classList.remove('show');$('miniIn').innerHTML='';hud();save()}

// ---------- state ----------
function add(type,x,y){const d=B[type],e={id:S.nid++,type,x,y,born:now()};
  if(d.kind==='pen')e.a=Array.from({length:d.slots},()=>({t0:d.feed?0:now()}));
  if(d.kind==='shop'){e.q=[];e.rdy=[];e.t0=0}
  S.ents.push(e);return e}
function newGame(){S={v:1,coins:120,xp:0,lvl:1,inv:{wheat:4},barnLvl:0,nid:1,ents:[],land:{'2,2':1,'3,2':1,'2,3':1,'3,3':1},orders:[],goal:0,
    stats:{planted:0,harvested:0,delivered:0,land:0,built:{},made:{}},mini:{},mute:false};
  add('hall',22,17);add('barn',17,17);add('market',27,18);
  for(const[x,y]of[[18,23],[20,23],[18,25],[20,25]])add('field',x,y);
  for(const[x,y]of[[16,16],[30,16],[31,29],[16,30],[26,28],[29,24]])add('tree',x,y);
  // a short street past the barn, the hall and the order stall, and a lane down to a bridge over the river
  for(let x=16;x<=29;x++)add('path',x,20);for(let y=21;y<=RIV_TOP[BRIDGE_X]+RIV_W[BRIDGE_X];y++)add('path',BRIDGE_X,y);
  for(const e of S.ents){e.born=0;e.free=1}
  for(let i=0;i<5;i++)S.orders.push({wait:now()+i*5000});
  reindex();save()}
function reindex(){for(const R of REC.values())freeComp(R);E.clear();occ.fill(0);for(const e of S.ents){E.set(e.id,e);const d=B[e.type];for(let j=0;j<d.h;j++)for(let i=0;i<d.w;i++)occ[(e.y+j)*MAP+e.x+i]=e.id}REC.clear();warmI=0;landChanged()}
// A town saved before the river existed may have buildings where the water now runs: each goes to the nearest free spot on
// its owner's land (a road stays and becomes a bridge). In a town with no free spot, the decorations standing on the nearest
// spot that would do are sold back at full price to make room. If that fails too, the town hall, the barn and the order stall
// (which cannot be bought again) get the nearest plot of forest cleared for them, and anything else is sold back at full price.
function dryOut(){moved=[];dry={sold:0,coins:0,plots:0};const wet=[];
  for(const e of S.ents){const d=B[e.type];if(e.type==='path')continue;let w=false;for(let j=0;j<d.h;j++)for(let i=0;i<d.w;i++)if(isWater(e.x+i,e.y+j))w=true;if(w)wet.push(e)}
  if(!wet.length)return;wet.sort((a,b)=>!B[a.type].cat-!B[b.type].cat).reverse();
  const sell=o=>{const c=B[o.type].cost||0;S.ents.splice(S.ents.indexOf(o),1);S.coins+=c;dry.sold++;dry.coins+=c},
    spare=o=>{const d=B[o.type];return!!d.rm&&d.kind==='decor'&&!wet.includes(o)};
  // the nearest spot: free, or (clear) one that only decorations stand on
  const spot=(e,clear)=>{const d=B[e.type];let best=null,bd=1e9;for(let y=0;y<=MAP-d.h;y++)for(let x=0;x<=MAP-d.w;x++){let q=(x-e.x)*(x-e.x)+(y-e.y)*(y-e.y);if(q>=bd)continue;
      if(!clear){if(canPlace(e.type,x,y,e.id)){bd=q;best=[x,y]}continue}
      let ok=true;const hit=new Set();for(let j=0;j<d.h&&ok;j++)for(let i=0;i<d.w;i++){if(!landOK(x+i,y+j)||isWater(x+i,y+j)){ok=false;break}const o=E.get(occ[(y+j)*MAP+x+i]);if(o&&o!==e){if(spare(o))hit.add(o);else{ok=false;break}}}
      if(ok&&(q+=30*hit.size)<bd){bd=q;best=[x,y,hit]}}return best};
  for(const e of wet){const d=B[e.type];let to=spot(e,false);
    if(!to&&d.kind!=='decor'){to=spot(e,true);if(to){for(const o of to[2])sell(o);reindex()}}
    if(!to&&!d.cat){let k=null,kd=1e9;for(let cy=0;cy<MAP/CH;cy++)for(let cx=0;cx<MAP/CH;cx++)if(buyable(cx,cy)){const q=Math.hypot((cx+.5)*CH-e.x,(cy+.5)*CH-e.y);if(q<kd){kd=q;k=cx+','+cy}}
      if(k){S.land[k]=1;dry.plots++;to=spot(e,false)}}
    if(to){e.x=to[0];e.y=to[1];moved.push(e.id)}else if(d.cat)sell(e);   // (a hall, barn or stall with nowhere at all to go stays where it is)
    reindex()}}
function save(){if(!S)return;try{localStorage.setItem(KEY,JSON.stringify(S));lastSave=now()}catch(e){}}
// A save from an older or newer version is repaired, never thrown away: unknown things are dropped, missing ones get defaults,
// and if it still cannot be read the raw text is kept under a backup key before a new town is made.
function load(){let raw=null;try{raw=localStorage.getItem(KEY);const s=JSON.parse(raw);if(!s||s.v!==1||!Array.isArray(s.ents))throw 0;
  const d={coins:0,xp:0,lvl:1,inv:{},barnLvl:0,nid:1,land:{'2,2':1,'3,2':1,'2,3':1,'3,3':1},orders:[],goal:0,mini:{},mute:false};for(const k in d)if(s[k]==null)s[k]=d[k];
  s.stats=Object.assign({planted:0,harvested:0,delivered:0,land:0},s.stats||{});s.stats.built=s.stats.built||{};s.stats.made=s.stats.made||{};
  s.ents=s.ents.filter(e=>e&&B[e.type]&&e.x>=0&&e.y>=0&&e.x+B[e.type].w<=MAP&&e.y+B[e.type].h<=MAP);
  for(const e of s.ents){const b=B[e.type];if(b.kind==='shop'){e.q=(e.q||[]).filter(i=>b.rec[i]);e.rdy=(e.rdy||[]).filter(k=>GOODS[k]);e.t0=e.t0||0}if(b.kind==='pen'&&!Array.isArray(e.a))e.a=Array.from({length:b.slots},()=>({t0:0}));if(e.crop&&!CROPS[e.crop])e.crop=null}
  for(const k in s.inv)if(!GOODS[k]||!(s.inv[k]>0))delete s.inv[k];
  s.orders=s.orders.map(o=>o&&(o.wait||(o.items&&Object.keys(o.items).every(k=>GOODS[k])))?o:{wait:now()});while(s.orders.length<5)s.orders.push({wait:now()});
  s.nid=Math.max(s.nid,1,...s.ents.map(e=>e.id+1));S=s;reindex();dryOut();return true}catch(e){if(raw)try{localStorage.setItem(KEY+'.backup',raw)}catch(_){}return false}}
const have=k=>S.inv[k]||0,invCount=()=>{let n=0;for(const k in S.inv)n+=S.inv[k];return n},cap=()=>75+50*S.barnLvl;
const count=t=>{let n=0;for(const e of S.ents)if(e.type===t)n++;return n};
const pop=()=>{let n=0;for(const e of S.ents)n+=B[e.type].kind==='house'?B[e.type].pop:0;return n};
const popCap=()=>{let n=25;for(const e of S.ents)n+=B[e.type].cap||0;return n};
const xpNeed=l=>20+16*l*l;
function cost(t){const d=B[t],c=count(t);return Math.round(d.cost*(1+(d.kind==='house'||t==='field'?.2*c:t==='park'?.5*c:0)))}
function give(k,n){if(invCount()+n>cap())return false;S.inv[k]=have(k)+n;return true}
function take(k,n){S.inv[k]=have(k)-n;if(S.inv[k]<=0)delete S.inv[k]}
const canPay=inp=>Object.keys(inp).every(k=>have(k)>=inp[k]);
const landOK=(tx,ty)=>tx>=0&&ty>=0&&tx<MAP&&ty<MAP&&!!S.land[(tx/CH|0)+','+(ty/CH|0)];
// nothing stands on water except a road, which becomes a bridge
function canPlace(t,x,y,ign){const d=B[t];for(let j=0;j<d.h;j++)for(let i=0;i<d.w;i++){if(!landOK(x+i,y+j)||(t!=='path'&&isWater(x+i,y+j)))return false;const o=occ[(y+j)*MAP+x+i];if(o&&o!==ign)return false}return true}
const owned=()=>Object.keys(S.land).length,landCost=()=>Math.round(15*Math.pow(owned()-3,1.4))*10,landLvl=()=>1+Math.ceil(owned()/2);
function buyable(cx,cy){if(cx<0||cy<0||cx>=MAP/CH||cy>=MAP/CH||S.land[cx+','+cy])return false;return!!(S.land[(cx-1)+','+cy]||S.land[(cx+1)+','+cy]||S.land[cx+','+(cy-1)]||S.land[cx+','+(cy+1)])}
function lockReason(t){const d=B[t];if((d.lvl||1)>S.lvl)return'Level '+d.lvl;if(d.need&&pop()<d.need)return'Needs '+d.need+' people';if(d.max&&count(t)>=d.max)return'Already built';
  if(t==='field'&&count(t)>=6+2*S.lvl)return'More at next level';if(d.kind==='house'&&pop()+d.pop>popCap())return'Town is full';return''}

// ---------- feedback ----------
let AC=null;
function tone(f,d,type,vol,slide,delay){if(!S||S.mute)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();
  const o=AC.createOscillator(),gn=AC.createGain(),t=AC.currentTime+(delay||0);o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(f*slide,t+d);
  gn.gain.setValueAtTime(.0001,t);gn.gain.exponentialRampToValueAtTime(vol||.15,t+.012);gn.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(gn).connect(AC.destination);o.start(t);o.stop(t+d+.02)}catch(e){}}
const sPop=()=>tone(520+rnd(0,120),.09,'sine',.13,1.3),sCoin=()=>{tone(880,.1,'triangle',.14);tone(1320,.18,'triangle',.12,1,.07)},sBad=()=>tone(180,.15,'sine',.12,.7),
  sFan=()=>[0,4,7,12].forEach((s,i)=>tone(392*Math.pow(2,s/12),.3,'triangle',.15,1,i*.1));
function toast(s){const el=document.createElement('div');el.className='toast';el.innerHTML=emo(s);$('toasts').appendChild(el);while($('toasts').children.length>3)$('toasts').firstChild.remove();setTimeout(()=>el.remove(),2400)}
function float(e,s,c,ic){const R=recOf(e);floats.push({x:R.cx+rnd(-8,8),y:topOf(R)+rnd(-6,6),s,c:c||'#fff',ic:ic||null,life:1.3,max:1.3})}   // ic: a drawn icon after the text
function burst(e,n,col){const R=recOf(e),x=R.cx,y=R.cy-(R.d.flat?4:16);for(let i=0;i<n;i++){const a=rnd(0,7),sp=rnd(40,150);sparks.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-70,life:rnd(.4,.8),c:col||'#ffd24d',r:rnd(2,4)})}}
function confetti(n){const w=cw||innerWidth;for(let i=0;i<n;i++)conf.push({x:rnd(0,w),y:rnd(-60,-10),vx:rnd(-60,60),vy:rnd(40,160),rot:rnd(0,7),vr:rnd(-8,8),w:rnd(6,10),h:rnd(4,7),c:pick(['#ffd166','#ff5a76','#79e6d4','#b57aff','#fff','#7fcf62']),life:rnd(2.5,4)})}
function bump(id){const el=$(id);el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump')}
function earn(c,xp,e){if(c){S.coins+=c;bump('pc')}if(xp)addXp(xp);if(e&&c>0)float(e,'+'+c,'#ffe07a','coin')}
function addXp(n){S.xp+=n;const ups=[];while(S.xp>=xpNeed(S.lvl)){S.xp-=xpNeed(S.lvl);S.lvl++;ups.push(S.lvl)}if(ups.length)levelUp(ups)}
function levelUp(ups){let rew=0;const u=[];for(const l of ups){rew+=15*l;
  for(const k in CROPS)if(CROPS[k].lvl===l)u.push(ico(k)+' '+GOODS[k].n);
  for(const t in B){const d=B[t];if(d.lvl===l&&d.cat)u.push(ico('hammer')+' '+d.n);if(d.rec)for(const r of d.rec)if(r.lvl===l)u.push(ico(r.g)+' '+GOODS[r.g].n)}}
  S.coins+=rew;if($('tool').classList.contains('crops'))cropBar();
  $('lut').textContent='Level '+S.lvl+'!';$('lur').innerHTML='Reward: '+ico('coin')+' '+rew;$('luu').innerHTML=u.length?'<b>New:</b><br>'+u.join('<br>'):'';$('lvlup').classList.add('show');confetti(140);sFan()}
$('luok').onclick=()=>$('lvlup').classList.remove('show');

// ---------- farm actions ----------
const ripe=e=>e.crop&&now()>=e.t0+CROPS[e.crop].t*1000;
function plant(e,c){if(e.crop)return false;const k=CROPS[c];if(S.coins<k.cost){toast('Not enough coins');sBad();return false}S.coins-=k.cost;e.crop=c;e.t0=now();S.stats.planted++;sPop();return true}
function harvest(e){if(!ripe(e))return false;const c=e.crop;if(!give(c,2)){toast('The barn is full: sell or upgrade it');sBad();return false}e.crop=null;S.stats.harvested++;addXp(CROPS[c].xp);float(e,'+2',null,c);burst(e,6,'#c8f08a');sPop();return true}
function updShop(e){const d=B[e.type];let ch=false;while(e.q.length){const r=d.rec[e.q[0]];if(now()>=e.t0+r.t*1000){for(let i=0;i<(r.out||1);i++)e.rdy.push(r.g);e.q.shift();e.t0+=r.t*1000;ch=true}else break}if(!e.q.length)e.t0=0;return ch}
function collectShop(e){let got=0;while(e.rdy.length){const k=e.rdy[0];if(!give(k,1)){toast('The barn is full: sell or upgrade it');break}e.rdy.shift();S.stats.made[k]=(S.stats.made[k]|0)+1;addXp(Math.max(1,GOODS[k].v/8|0));float(e,'+1',null,k);got++}if(got){sPop();burst(e,8)}return got}
function make(e,i){const d=B[e.type],r=d.rec[i];if((r.lvl||1)>S.lvl)return;if(e.q.length>=3){toast('The queue is full');return}if(e.rdy.length>=6){toast('Collect what is ready first');return}
  if(!canPay(r.in)){toast('Missing ingredients');sBad();return}for(const k in r.in)take(k,r.in[k]);if(!e.q.length)e.t0=now();e.q.push(i);sPop()}
function penTap(e){const d=B[e.type],n=now();let got=0,fed=0,full=false,left=1e9;
  for(const a of e.a)if(a.t0&&n>=a.t0+d.t*1000){if(give(d.out,1)){a.t0=d.feed?0:n;got++;S.stats.made[d.out]=(S.stats.made[d.out]|0)+1;addXp(Math.max(1,GOODS[d.out].v/8|0))}else full=true}
  if(d.feed)for(const a of e.a)if(!a.t0&&have(d.feed)>0){take(d.feed,1);a.t0=n;fed++}
  for(const a of e.a)if(a.t0)left=Math.min(left,(a.t0+d.t*1000-n)/1000);
  if(got){float(e,'+'+got,null,d.out);burst(e,8);sPop()}
  if(full)toast('The barn is full: sell or upgrade it');
  else if(!got&&!fed){if(d.feed&&e.a.some(a=>!a.t0))toast('Needs '+ico(d.feed)+' '+GOODS[d.feed].n+': make it at the Feed mill');else toast(d.n+': '+ico(d.out)+' in '+fmt(left))}
  else if(fed&&!got)toast('Fed! '+ico(d.out)+' in '+fmt(d.t))}

// ---------- orders ----------
// goods the town can really make now: a product counts only if every ingredient does, and an animal's only if its feed does
function availGoods(){const ok=new Set();for(const c in CROPS)if(CROPS[c].lvl<=S.lvl)ok.add(c);let ch=true;
  while(ch){ch=false;for(const e of S.ents){const d=B[e.type];
    if(d.kind==='shop')for(const r of d.rec)if(!ok.has(r.g)&&(r.lvl||1)<=S.lvl&&Object.keys(r.in).every(k=>ok.has(k))){ok.add(r.g);ch=true}
    if(d.kind==='pen'&&!ok.has(d.out)&&(!d.feed||ok.has(d.feed))){ok.add(d.out);ch=true}}}
  return[...ok].filter(k=>!GOODS[k].feed)}
function genOrder(){const a=availGoods(),n=1+(a.length>1&&Math.random()<.6)+(a.length>2&&Math.random()<.25),items={};let sum=0;
  while(Object.keys(items).length<n){const k=pick(a);if(items[k])continue;const v=GOODS[k].v,q=v<8?2+(Math.random()*5|0):v<40?1+(Math.random()*3|0):1+(Math.random()*2|0);items[k]=q;sum+=v*q}
  const f=pick(FOLK),coins=Math.ceil(sum*1.3)+5;return{items,coins,xp:Math.min(40,Math.ceil(coins/5)+1),face:f[0],who:f[1]}}
function deliver(i){const o=S.orders[i];if(!o||o.wait||!canPay(o.items))return;for(const k in o.items)take(k,o.items[k]);S.orders[i]={wait:now()+8000};S.stats.delivered++;
  const m=S.ents.find(e=>e.type==='market');earn(o.coins,o.xp,m);if(m)burst(m,22);sCoin();toast(o.face+' '+o.who+' says thanks! +'+o.coins+' 🪙')}

// ---------- goals ----------
function checkGoal(){if(S.goal>=GOALS.length){setGoal(ico('trophy')+' All goals done. The town is yours!');return}const q=GOALS[S.goal],v=Math.min(q.n,q.k(S.stats,S,pop()));
  if(v>=q.n){S.goal++;S.coins+=q.r;bump('pc');toast('🎯 Goal done: '+q.t+'  +'+q.r+' 🪙');confetti(60);sFan();const el=$('goal');el.classList.remove('done');void el.offsetWidth;el.classList.add('done');return checkGoal()}
  setGoal(ico('target')+' '+q.t+(q.n>1?'  ('+v+'/'+q.n+')':''))}
let goalWas='';function setGoal(h){if(h!==goalWas){goalWas=h;$('goal').innerHTML=h}}

// ---------- hud and sheets ----------
function hud(){$('lvn').textContent=S.lvl;$('xpb').style.width=Math.min(100,100*S.xp/xpNeed(S.lvl))+'%';$('coins').textContent=S.coins;$('pop').textContent=pop()+'/'+popCap();$('stor').textContent=invCount()+'/'+cap();
  let n=0;for(const o of S.orders)if(!o.wait&&canPay(o.items))n++;const b=$('obadge');b.style.display=n?'flex':'none';b.textContent=n;$('moveb').classList.toggle('on',moveMode)}
function openSheet(kind,arg){sheet={kind,arg};hideTool();$('sheet').classList.add('show');renderSheet()}
function closeSheet(){sheet=null;$('sheet').classList.remove('show')}
function renderSheet(){if(!sheet)return;const k=sheet.kind,el=$('sheetIn'),st=el.scrollTop;let h='';
  if(k==='build')h=buildHTML();else if(k==='orders')h=ordersHTML();else if(k==='barn')h=barnHTML();else if(k==='shop'){const e=E.get(sheet.arg);if(!e){closeSheet();return}h=shopHTML(e)}
  else if(k==='land')h=landHTML();else if(k==='hall')h=hallHTML();else if(k==='menu')h=menuHTML();
  el.innerHTML='<button class="x" data-a="close">✕</button>'+emo(h);el.scrollTop=st}
function buildHTML(){let h='<h3>Build</h3><div class="tabs">'+[['farm','Farm'],['town','Town'],['decor','Decor']].map(c=>`<button data-a="tab" data-v="${c[0]}" class="${buildTab===c[0]?'on':''}">${c[1]}</button>`).join('')+'</div><div class="grid">';
  for(const t in B){const d=B[t];if(d.cat!==buildTab)continue;const lock=lockReason(t),c=cost(t);
    const info=d.info||(d.kind==='house'?'+'+d.pop+' people':d.kind==='civic'?'Room for +'+d.cap:d.kind==='shop'?d.rec.map(r=>ico(r.g)).join(''):d.kind==='pen'?d.animal+' → '+ico(d.out):'');
    h+=`<button class="card ${lock?'lock':S.coins<c?'poor':''}" data-a="place" data-v="${t}"><img src="${thumb(t)}" alt=""><b>${d.n}</b><small>${lock||'🪙 '+c}</small><em>${info}</em></button>`}
  return h+'</div>'}
function ordersHTML(){let h='<h3>Orders</h3>';S.orders.forEach((o,i)=>{if(o.wait){h+=`<div class="order wait">Next order in ${fmt((o.wait-now())/1000)}</div>`;return}const ok=canPay(o.items);
  h+=`<div class="order"><div class="who">${o.face} <b>${o.who}</b> would like:</div><div class="items">`+Object.keys(o.items).map(k=>`<span class="${have(k)>=o.items[k]?'ok':'no'}">${ico(k)} ${Math.min(have(k),o.items[k])}/${o.items[k]}</span>`).join('')+
  `</div><div class="rew">🪙 ${o.coins} · ⭐ ${o.xp}</div><div class="btns"><button class="go" data-a="deliver" data-v="${i}" ${ok?'':'disabled'}>Deliver</button><button class="btn" data-a="skip" data-v="${i}">Skip</button></div></div>`});return h}
function barnHTML(){const n=invCount(),c=cap(),up=100*(S.barnLvl+1),sel=sheet.arg;let h=`<h3>Barn</h3><div><b>${n} / ${c}</b> stored</div><div class="capbar"><i style="width:${100*n/c}%"></i></div><button class="btn wide" data-a="upbarn">Upgrade: +25 room for 🪙 ${up}</button><div class="inv">`;
  const ks=Object.keys(S.inv);if(!ks.length)h+='</div><p>Nothing stored yet. Harvest a field!</p>';else{for(const k of ks)h+=`<button data-a="sel" data-v="${k}" class="${sel===k?'on':''}">${ico(k)}<small>${S.inv[k]}</small></button>`;h+='</div>'}
  if(sel&&have(sel)){const p=Math.max(1,Math.ceil(GOODS[sel].v*.5));h+=`<div class="row"><span class="big">${ico(sel)}</span><div class="mid"><b>${GOODS[sel].n}</b><small>Sells for 🪙 ${p} each</small></div><button data-a="sell" data-v="1">Sell 1</button><button data-a="sell" data-v="all">Sell all</button></div>`}return h}
function shopHTML(e){const d=B[e.type];let h=`<h3>${d.n}</h3><div class="queue">`;
  e.rdy.slice(0,6).forEach(k=>h+=`<span class="slot done">${ico(k)}<small>ready</small></span>`);
  e.q.forEach((ri,i)=>{const r=d.rec[ri];h+=`<span class="slot">${ico(r.g)}<small>${i===0?fmt((e.t0+r.t*1000-now())/1000):'next'}</small></span>`});
  for(let i=e.q.length;i<3;i++)h+='<span class="slot empty"></span>';h+='</div>';
  if(e.rdy.length)h+='<button class="go wide" data-a="collect">Collect</button>';
  d.rec.forEach((r,i)=>{if((r.lvl||1)>S.lvl){h+=`<div class="row" style="opacity:.5"><span class="big">${ico(r.g)}</span><div class="mid"><b>${GOODS[r.g].n}</b><small>Unlocks at level ${r.lvl}</small></div></div>`;return}
    h+=`<div class="row"><span class="big">${ico(r.g)}</span><div class="mid"><b>${GOODS[r.g].n}${r.out?' ×'+r.out:''}</b> <small>⏱ ${fmt(r.t)}</small><div class="ing">`+Object.keys(r.in).map(k=>`<span class="${have(k)>=r.in[k]?'ok':'no'}">${ico(k)} ${have(k)}/${r.in[k]}</span>`).join('')+`</div></div><button class="go" data-a="make" data-v="${i}" ${canPay(r.in)&&e.q.length<3&&e.rdy.length<6?'':'disabled'}>Make</button></div>`});return h}
function landHTML(){const c=landCost(),l=landLvl();return`<h3>Clear this land?</h3><p>A new plot of forest, ready for fields and houses.</p>`+(S.lvl<l?`<p class="no"><b>Needs level ${l}.</b></p>`:`<button class="go wide" data-a="buyland" ${S.coins>=c?'':'disabled'}>Buy for 🪙 ${c}</button>`)}
function hallHTML(){let h='<h3>Town hall</h3>';GOALS.forEach((q,i)=>{if(i<S.goal-2||i>S.goal+3)return;const done=i<S.goal,v=done?q.n:Math.min(q.n,q.k(S.stats,S,pop()));
  h+=`<div class="row" style="${i>S.goal?'opacity:.55':''}"><span class="big">${done?ico('tick'):i===S.goal?ico('target'):'<i class="ic dim i-target"></i>'}</span><div class="mid"><b>${q.t}</b><small>${done?'Done':v+' / '+q.n} · 🪙 ${q.r}</small></div></div>`});
  return h+`<p><small>${pop()} people · ${S.stats.delivered} orders delivered · ${S.stats.harvested} harvests · ${owned()} plots of land</small></p>`}
function menuHTML(){return`<h3>Menu</h3><button class="btn wide" data-a="mute">Sound: ${S.mute?'off':'on'}</button><button class="btn wide" data-a="home">Start screen</button><button class="btn wide" data-a="hall">Goals</button>`}
const ACT={
 close:closeSheet,
 build:()=>sheet&&sheet.kind==='build'?closeSheet():(endModes(),openSheet('build')),
 orders:()=>sheet&&sheet.kind==='orders'?closeSheet():(endModes(),openSheet('orders')),
 barn:()=>sheet&&sheet.kind==='barn'?closeSheet():(endModes(),openSheet('barn')),
 menu:()=>sheet&&sheet.kind==='menu'?closeSheet():(endModes(),openSheet('menu')),
 hall:()=>openSheet('hall'),
 move:()=>{const on=!moveMode;endModes();closeSheet();moveMode=on;if(on)showTool('<span>Move mode: tap a building, then tap its new spot.</span><button data-a="cancel">Done</button>')},
 tab:v=>{buildTab=v;renderSheet()},
 place:v=>{const l=lockReason(v);if(l){toast(B[v].n+': '+l);sBad();return}if(S.coins<cost(v)){toast('Not enough coins');sBad();return}closeSheet();startPlace(v)},
 deliver:v=>{deliver(+v);renderSheet()},
 skip:v=>{S.orders[+v]={wait:now()+30000};renderSheet()},
 upbarn:()=>{const c=100*(S.barnLvl+1);if(S.coins<c){toast('Not enough coins');sBad();return}S.coins-=c;S.barnLvl++;sCoin();toast('Barn upgraded: room for '+cap());renderSheet()},
 sel:v=>{sheet.arg=v;renderSheet()},
 sell:v=>{const k=sheet.arg,n=v==='all'?have(k):1,p=Math.max(1,Math.ceil(GOODS[k].v*.5));if(!have(k))return;take(k,n);S.coins+=p*n;bump('pc');sCoin();renderSheet()},
 collect:()=>{collectShop(E.get(sheet.arg));renderSheet()},
 make:v=>{make(E.get(sheet.arg),+v);renderSheet()},
 buyland:()=>{const c=landCost();if(S.coins<c||S.lvl<landLvl())return;S.coins-=c;S.land[sheet.arg]=1;landChanged();S.stats.land++;addXp(20);closeSheet();confetti(80);sFan();toast('New land cleared!')},
 mute:()=>{S.mute=!S.mute;renderSheet()},
 home:()=>{closeSheet();showHome()},
 crop:v=>{tool=v;if(selField&&!selField.crop)plant(selField,v);selField=null;cropBar()},
 ok:confirmPlace,cancel:()=>{endModes()},remove:removeGhost
};
function onAct(ev){const b=ev.target.closest('[data-a]');if(!b||b.disabled)return;ev.stopPropagation();const f=ACT[b.dataset.a];if(f){f(b.dataset.v);hud()}}
for(const id of['nav','tool','sheet'])$(id).addEventListener('click',onAct);
$('sheet').addEventListener('pointerdown',()=>pressing=true);for(const k of['pointerup','pointercancel'])addEventListener(k,()=>setTimeout(()=>pressing=false,60));

// ---------- tool bar: crops, placing, moving ----------
function showTool(h,crops){const el=$('tool');el.innerHTML=emo(h);el.classList.add('show');el.classList.toggle('crops',!!crops)}
function hideTool(){$('tool').classList.remove('show')}
function endModes(){ghost=null;moveMode=false;tool=null;selField=null;hideTool()}
function cropBar(){let h='';for(const c in CROPS){const k=CROPS[c];if(k.lvl>S.lvl)continue;h+=`<button class="crop ${tool===c?'on':''}" data-a="crop" data-v="${c}">${ico(c)}<small>${k.cost?ico('coin')+k.cost:'free'}</small><small>${fmt(k.t).replace(' ','')}</small></button>`}
  showTool(h+'<button class="shut" data-a="cancel">✕</button>',1)}
function startPlace(t){endModes();const d=B[t],c=ISO.toTile(cam.x,cam.y),cx=Math.round(c.tx-d.w/2),cy=Math.round(c.ty-d.h/2);let best=null,any=null;
  // the nearest free spot to the middle of the view, preferring one with a clear tile all round so walls do not hide the neighbours
  const tall=(x,y)=>{if(x<0||y<0||x>=MAP||y>=MAP)return false;const o=E.get(occ[y*MAP+x]);return!!o&&!B[o.type].flat},
    roomy=(x,y)=>{for(let i=-1;i<=d.w;i++)if(tall(x+i,y-1)||tall(x+i,y+d.h))return false;for(let j=0;j<d.h;j++)if(tall(x-1,y+j)||tall(x+d.w,y+j))return false;return true};
  for(let r=0;r<16&&!best;r++)for(let j=-r;j<=r&&!best;j++)for(let i=-r;i<=r;i++)if(Math.max(Math.abs(i),Math.abs(j))===r&&canPlace(t,cx+i,cy+j)){if(d.flat||d.kind==='decor'||roomy(cx+i,cy+j)){best=[cx+i,cy+j];break}any=any||[cx+i,cy+j]}
  best=best||any;if(!best)toast('No room here: move the view, or clear more land');ghost={type:t,x:best?best[0]:cx,y:best?best[1]:cy};placeBar()}
function placeBar(){if(!ghost)return;const d=B[ghost.type];
  if(ghost.move)showTool(`<span>Tap a new spot for the ${d.n}.</span><button class="go" data-a="ok">✓ Move here</button>`+(d.rm?`<button data-a="remove">🗑 Remove</button>`:'')+'<button data-a="cancel">✕</button>');
  else if(ghost.type==='path')showTool(`<span>Road (🪙 ${cost('path')} a tile): tap or drag on the map to lay it. Over the river it becomes a bridge.</span><button class="go" data-a="cancel">Done</button>`);
  else if(d.repeat)showTool(`<span>${d.n} (🪙 ${cost(ghost.type)}): tap the map to place.</span><button class="go" data-a="cancel">Done</button>`);
  else showTool(`<span>Tap the map to choose a spot.</span><button class="go" data-a="ok">✓ Build ${d.n} · 🪙 ${cost(ghost.type)}</button><button data-a="cancel">✕</button>`)}
function confirmPlace(){if(!ghost)return;const t=ghost.type,d=B[t];
  if(ghost.move){const e=ghost.move;if(!canPlace(t,ghost.x,ghost.y,e.id)){toast("It doesn't fit there");sBad();return}e.x=ghost.x;e.y=ghost.y;e.born=now();reindex();ghost=null;sPop();
    showTool('<span>Move mode: tap a building, then tap its new spot.</span><button data-a="cancel">Done</button>');return}
  const l=lockReason(t),c=cost(t);if(l){toast(d.n+': '+l);sBad();if(d.repeat)endModes();return}if(S.coins<c){toast('Not enough coins');sBad();return}
  if(!canPlace(t,ghost.x,ghost.y)){toast("It doesn't fit there");sBad();return}
  S.coins-=c;const e=add(t,ghost.x,ghost.y);reindex();S.stats.built[t]=(S.stats.built[t]|0)+1;if(d.kind!=='decor')addXp(Math.min(40,c/12|0));burst(e,d.flat?4:16,'#fff3c4');tone(300,.12,'triangle',.14,1.6);
  if(d.repeat)placeBar();else{ghost=null;hideTool();if(d.kind==='house')float(e,'+'+d.pop,null,'house');if(d.kind==='civic')float(e,'Room +'+d.cap)}}
function removeGhost(){if(!ghost||!ghost.move)return;const e=ghost.move,d=B[e.type];if(!d.rm)return;if(e.crop){toast('Harvest it first');return}const back=e.free?0:Math.floor(d.cost/2);S.ents.splice(S.ents.indexOf(e),1);reindex();S.coins+=back;ghost=null;toast(back?'Removed. +'+back+' 🪙':'Removed.');
  showTool('<span>Move mode: tap a building, then tap its new spot.</span><button data-a="cancel">Done</button>')}

// ---------- taps on the map ----------
function entTap(e){const d=B[e.type];
  if(d.kind==='field'){closeSheet();if(ripe(e)){harvest(e);return}if(e.crop){toast(ico(e.crop)+' ready in '+fmt((e.t0+CROPS[e.crop].t*1000-now())/1000));return}selField=e;if(tool)plant(e,tool);cropBar();return}
  endModes();
  if(d.kind==='shop'){updShop(e);collectShop(e);openSheet('shop',e.id)}
  else if(d.kind==='pen'){closeSheet();penTap(e)}
  else if(d.kind==='mini'){closeSheet();if(MINI[e.type])MINI[e.type].open(e);else toast(d.n+': opening soon')}
  else if(d.kind==='barn')openSheet('barn');else if(d.kind==='market')openSheet('orders');else if(d.kind==='hall')openSheet('hall');
  else if(e.type==='path')closeSheet();
  else{closeSheet();toast(d.n+(d.kind==='house'?': home to '+d.pop+' people':d.kind==='civic'?': room for '+d.cap+' more people':''))}}
// a tap that is resolved by the tile alone (also what the test hook uses)
function tapTile(tx,ty){
  if(ghost){const d=B[ghost.type];ghost.x=tx-(d.w>>1);ghost.y=ty-(d.h>>1);if(d.repeat&&!ghost.move)confirmPlace();return}
  if(tx<0||ty<0||tx>=MAP||ty>=MAP)return;
  if(!landOK(tx,ty)){const cx=tx/CH|0,cy=ty/CH|0;if(buyable(cx,cy)){endModes();openSheet('land',cx+','+cy)}return}
  const e=E.get(occ[ty*MAP+tx]);
  if(moveMode){if(e){ghost={type:e.type,x:e.x,y:e.y,move:e};placeBar()}return}
  if(e)entTap(e);else{closeSheet();endModes()}}
// a tap at a point of the screen: a bubble gives its own building, a building is hit anywhere on its picture, otherwise the tile under the finger decides
function tapAt(sx,sy){const t=tileAt(sx,sy);
  if(!ghost){const e=bubAt(sx,sy)||pickAt(sx,sy,moveMode);
    if(e&&landOK(e.x,e.y)){if(moveMode){ghost={type:e.type,x:e.x,y:e.y,move:e};placeBar()}else entTap(e);return}}
  tapTile(t[0],t[1])}

// ---------- the angled view: projection, camera, picking ----------
const cv=$('c'),g=cv.getContext('2d');let cw=0,ch=0,dpr=1;
function fit(){const b=document.body,w=b.clientWidth,h=b.clientHeight,d=Math.min(2.5,window.devicePixelRatio||1);if(w===cw&&h===ch&&d===dpr)return;dpr=d;cw=w;ch=h;cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr)}
// The page is sized from the visible area. Some phones report the wrong height at launch and only correct it after a
// rotation, so measure again a few times after start and whenever the view changes.
function setVh(){const v=window.visualViewport,h=Math.round(v?v.height:innerHeight);document.documentElement.style.setProperty('--vh',h+'px');window.scrollTo(0,0);fit()}
for(const k of['resize','orientationchange','pageshow','fullscreenchange','webkitfullscreenchange'])addEventListener(k,()=>{setVh();setTimeout(setVh,250);setTimeout(setVh,800)});
if(window.visualViewport)visualViewport.addEventListener('resize',setVh);
for(const ms of[0,100,400,1000,2500,5000])setTimeout(setVh,ms);
const fsRoot=document.documentElement,fsOn=()=>document.fullscreenElement||document.webkitFullscreenElement;
if(!(fsRoot.requestFullscreen||fsRoot.webkitRequestFullscreen))$('fs').style.display='none';
$('fs').onclick=()=>{try{if(fsOn())(document.exitFullscreen||document.webkitExitFullscreen).call(document);else{const p=(fsRoot.requestFullscreen||fsRoot.webkitRequestFullscreen).call(fsRoot,{navigationUI:'hide'});if(p&&p.catch)p.catch(()=>{})}}catch(e){}};

// screen (CSS px) <-> map pixels <-> tiles. cam.x, cam.y is the map pixel at the middle of the screen.
const toW=(sx,sy)=>[(sx-cw/2)/cam.z+cam.x,(sy-ch/2)/cam.z+cam.y];
const tileAt=(sx,sy)=>{const m=toW(sx,sy);return[Math.floor(m[1]/32+m[0]/64),Math.floor(m[1]/32-m[0]/64)]};
ISO.toView=(X,Y)=>({x:(X-cam.x)*cam.z+cw/2,y:(Y-cam.y)*cam.z+ch/2});
ISO.fromView=(sx,sy)=>{const m=toW(sx,sy);return{x:m[0],y:m[1]}};
function clampCam(){cam.z=Math.max(.4,Math.min(2.4,cam.z));const a=Math.max(-3,Math.min(MAP+3,cam.y/32+cam.x/64)),b=Math.max(-3,Math.min(MAP+3,cam.y/32-cam.x/64));cam.x=(a-b)*32;cam.y=(a+b)*16}
function zoomAt(sx,sy,z){const m=toW(sx,sy);cam.z=z;clampCam();cam.x=m[0]-(sx-cw/2)/cam.z;cam.y=m[1]-(sy-ch/2)/cam.z;clampCam()}

// Pictures. Each building is ART[type].sprite(variant) with variant = id % variants; a type with no art gets a plain lit box.
const KIT=typeof K!=='undefined'?K:null,SPR={},MASK=new Map(),THUMB={},BAD={};
function oops(k,err){if(BAD[k])return;BAD[k]=1;try{console.error('Appletown: '+k+' failed',err)}catch(_){}}
const BOXCOL={house:'#ffdf8a',shop:'#ffc79f',pen:'#b6e34a',civic:'#bbe0f5',hall:'#fbf6ea',barn:'#c9432f',market:'#f6cf4f',mini:'#d8c5f2',field:'#a8703f',decor:'#6fbf3d'};
function plainSprite(type){const d=B[type],col=type==='path'?'#858a9c':BOXCOL[d.kind]||'#cbc3b4',up=d.flat?0:d.kind==='decor'?16:d.w*d.h>4?40:30,m=d.flat?.04:.14;
  if(KIT&&type==='path')return KIT.sprite(1,1,4,q=>{const G=KIT.PAL.ground;KIT.tile(q,.02,.02,G.pavement,.96,.96);KIT.tile(q,.02,.15,G.road,.96,.7);KIT.line(q,[[.1,.5,0],[.38,.5,0]],G.roadLine,1.5);KIT.line(q,[[.62,.5,0],[.9,.5,0]],G.roadLine,1.5)});
  if(KIT)return KIT.sprite(d.w,d.h,up+6,q=>{if(d.flat)KIT.tile(q,m,m,col,d.w-2*m,d.h-2*m);else KIT.box(q,{x:m,y:m,w:d.w-2*m,h:d.h-2*m,up,col,shadow:true})});
  // no toolkit at all: three flat faces
  const L=d.h*32+4,T=up+4,W=(d.w+d.h)*32+8,H=(d.w+d.h)*16+up+8,c=document.createElement('canvas');c.width=W*2;c.height=H*2;const q=c.getContext('2d');q.setTransform(2,0,0,2,L*2,T*2);
  const P=(x,y,z)=>[(x-y)*32,(x+y)*16-z],face=(pts,f)=>{q.beginPath();pts.forEach((p,i)=>i?q.lineTo(p[0],p[1]):q.moveTo(p[0],p[1]));q.closePath();q.fillStyle=f;q.fill()},x0=m,y0=m,x1=d.w-m,y1=d.h-m;
  if(up){face([P(x0,y1,0),P(x1,y1,0),P(x1,y1,up),P(x0,y1,up)],col);face([P(x1,y1,0),P(x1,y0,0),P(x1,y0,up),P(x1,y1,up)],col);face([P(x1,y1,0),P(x1,y0,0),P(x1,y0,up),P(x1,y1,up)],'rgba(40,20,70,.25)')}
  face([P(x0,y0,up),P(x1,y0,up),P(x1,y1,up),P(x0,y1,up)],col);face([P(x0,y0,up),P(x1,y0,up),P(x1,y1,up),P(x0,y1,up)],'rgba(255,255,230,.18)');return{c,ax:L,ay:T,w:W,h:H}}
function sprKey(type,id){const a=ART[type],n=a&&a.variants>0?a.variants|0:1;return type+':'+(((id|0)%n)+n)%n}
function sprOf(type,id){const a=ART[type],n=a&&a.variants>0?a.variants|0:1,v=(((id|0)%n)+n)%n,key=type+':'+v;let s=SPR[key];if(s)return s;
  if(a&&typeof a.sprite==='function')try{s=a.sprite(v)}catch(err){oops('ART.'+type+'.sprite',err)}
  if(!s||!s.c||!s.w)s=plainSprite(type);return SPR[key]=s}
// a small map of where a picture is solid (one cell per 2 x 2 px), used for taps, for the height of bubbles and to crop thumbnails
function maskOf(sp){let m=MASK.get(sp);if(m)return m;const w=Math.max(1,Math.ceil(sp.w/2)),h=Math.max(1,Math.ceil(sp.h/2)),c=document.createElement('canvas');c.width=w;c.height=h;
  const q=c.getContext('2d',{willReadFrequently:true}),a=new Uint8Array(w*h);let x0=w,x1=-1,y0=h,y1=-1;
  try{q.drawImage(sp.c,0,0,w,h);const px=q.getImageData(0,0,w,h).data;for(let i=0;i<w*h;i++)if(px[i*4+3]>110){a[i]=1;const x=i%w,y=i/w|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}catch(err){}
  if(y1<0){x0=y0=0;x1=w-1;y1=h-1}
  m={a,w,h,x0:x0*2,y0:y0*2,x1:x1*2+2,y1:y1*2+2,top:y0*2-sp.ay};MASK.set(sp,m);return m}
function thumb(t){if(THUMB[t])return THUMB[t];const sp=sprOf(t,0),m=maskOf(sp),q=sp.c.width/sp.w,x=Math.max(0,m.x0-5),y=Math.max(0,m.y0-5),w=Math.min(sp.w,m.x1+9)-x,h=Math.min(sp.h,m.y1+7)-y,c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w*q));c.height=Math.max(1,Math.round(h*q));c.getContext('2d').drawImage(sp.c,x*q,y*q,w*q,h*q,0,0,c.width,c.height);try{return THUMB[t]=c.toDataURL()}catch(err){return''}}

// One record per building: where it stands on the map and how it sorts. A picture is cut into upright strips, each with a
// depth key that lies between the nearest and the farthest point of the footprint in every screen column of the strip. A square
// footprint is one strip (key = the depth of its east and west corners); a long one needs one more strip per extra tile.
// Sorting every strip, tree and walker by that one number then draws each thing after all it overlaps that lies behind it.
const REC=new Map();let list=[],drawn=[];
function recOf(e){let R=REC.get(e.id);if(R&&R.e===e&&R.x===e.x&&R.y===e.y)return R;
  const d=B[e.type],w=d.w,h=d.h,s=Math.min(w,h),b=e.x+e.y;if(R)freeComp(R);R={e,d,x:e.x,y:e.y,X:(e.x-e.y)*32,Y:b*16,cx:(e.x-e.y)*32+(w-h)*16,cy:b*16+(w+h)*8,sp:null,wk:sprKey(e.type,e.id),parts:[]};
  const P=R.parts,I=Infinity;
  if(w===h)P.push({d:b+s,r:R,u0:-I,u1:I});
  else if(w>h){P.push({d:b+s,r:R,u0:-I,u1:s});for(let j=s;j<w;j++)P.push({d:b+j+1,r:R,u0:j,u1:j===w-1?I:j+1})}
  else{P.push({d:b+s,r:R,u0:-s,u1:I});for(let j=s;j<h;j++)P.push({d:b+j+1,r:R,u0:j===h-1?-I:-j-1,u1:-j})}
  REC.set(e.id,R);return R}
function topOf(R){if(!R.sp)R.sp=sprOf(R.e.type,R.e.id);return R.Y+maskOf(R.sp).top}
// front to back over what was drawn last frame; decorations give way to a working building behind or under them
function pickAt(sx,sy,any){const m=toW(sx,sy),mx=m[0],my=m[1];let dec=null;
  for(let i=drawn.length-1;i>=0;i--){const R=drawn[i],sp=R.sp;if(R.d.flat||!sp||!E.has(R.e.id))continue;const lx=mx-R.X+sp.ax,ly=my-R.Y+sp.ay;if(lx<0||ly<0||lx>=sp.w||ly>=sp.h)continue;
    const k=maskOf(sp);if(!k.a[(ly/2|0)*k.w+(lx/2|0)])continue;if(any||R.d.kind!=='decor')return R.e;dec=dec||R.e}
  const tx=Math.floor(my/32+mx/64),ty=Math.floor(my/32-mx/64),te=tx>=0&&ty>=0&&tx<MAP&&ty<MAP?E.get(occ[ty*MAP+tx])||null:null;
  return te&&(!dec||B[te.type].kind!=='decor')?te:dec||te}

// ---------- input ----------
const ptrs=new Map();let drag=null,pinch=null;
const roadTool=()=>ghost&&ghost.type==='path'&&!ghost.move;
function layRoad(tx,ty){if(tx<0||ty<0||tx>=MAP||ty>=MAP||isRoad(tx,ty)||!canPlace('path',tx,ty))return true;const c=cost('path');if(S.coins<c){toast('Not enough coins');sBad();return false}
  S.coins-=c;const e=add('path',tx,ty);reindex();S.stats.built.path=(S.stats.built.path|0)+1;burst(e,3,'#fff3c4');tone(300,.06,'triangle',.08,1.5);return true}
function paintAt(sx,sy){if(drag.fail)return;const t=tileAt(sx,sy),tx=t[0],ty=t[1];
  if(drag.paint==='road'){if(!layRoad(tx,ty))drag.fail=true;else if(ghost){ghost.x=tx;ghost.y=ty}return}
  paintEnt(pickAt(sx,sy))}   // what is seen under the finger: a field hidden behind a building is left alone
function paintEnt(e){if(drag.fail||!e||e.type!=='field'||E.get(e.id)!==e)return;
  if(drag.paint==='harvest'){if(ripe(e)&&!harvest(e))drag.fail=true}else if(!e.crop&&tool&&!plant(e,tool))drag.fail=true}
// every tile the finger crossed since the last event, so a fast stroke leaves no gaps
function paintTo(sx,sy){const n=Math.max(1,Math.ceil(Math.hypot(sx-drag.px,sy-drag.py)/(10*cam.z)));for(let i=1;i<=n;i++)paintAt(drag.px+(sx-drag.px)*i/n,drag.py+(sy-drag.py)*i/n);drag.px=sx;drag.py=sy}
cv.addEventListener('pointerdown',ev=>{if(paused)return;try{cv.setPointerCapture(ev.pointerId)}catch(_){}ptrs.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  if(ptrs.size===1){drag={x:ev.clientX,y:ev.clientY,px:ev.clientX,py:ev.clientY,cx:cam.x,cy:cam.y,moved:false,paint:null};
    if(roadTool()){const t=tileAt(ev.clientX,ev.clientY);if(isRoad(t[0],t[1])||canPlace('path',t[0],t[1]))drag.paint='road'}
    else if(!ghost&&!moveMode){const e=bubAt(ev.clientX,ev.clientY)||pickAt(ev.clientX,ev.clientY);if(e&&e.type==='field'){drag.e0=e;if(ripe(e))drag.paint='harvest';else if(!e.crop&&tool)drag.paint='plant'}}}
  else if(ptrs.size===2){const p=[...ptrs.values()];pinch={d:Math.max(1,Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)),z:cam.z,mx:(p[0].x+p[1].x)/2,my:(p[0].y+p[1].y)/2};drag=null}});
cv.addEventListener('pointermove',ev=>{if(!ptrs.has(ev.pointerId))return;ptrs.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  if(pinch&&ptrs.size>=2){const p=[...ptrs.values()],mx=(p[0].x+p[1].x)/2,my=(p[0].y+p[1].y)/2;cam.x-=(mx-pinch.mx)/cam.z;cam.y-=(my-pinch.my)/cam.z;pinch.mx=mx;pinch.my=my;
    zoomAt(mx,my,pinch.z*Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)/pinch.d);return}
  if(!drag)return;const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)>9){drag.moved=true;if(drag.paint==='road')paintAt(drag.x,drag.y);else if(drag.paint)paintEnt(drag.e0)}
  if(drag.moved){if(drag.paint){paintTo(ev.clientX,ev.clientY);hud()}else{cam.x=drag.cx-dx/cam.z;cam.y=drag.cy-dy/cam.z;clampCam()}}});
function pup(ev){if(!ptrs.has(ev.pointerId))return;ptrs.delete(ev.pointerId);if(ptrs.size<2)pinch=null;if(drag&&!drag.moved&&ev.type==='pointerup'){tapAt(ev.clientX,ev.clientY);hud()}if(!ptrs.size)drag=null}
cv.addEventListener('pointerup',pup);cv.addEventListener('pointercancel',pup);
cv.addEventListener('wheel',ev=>{ev.preventDefault();zoomAt(ev.clientX,ev.clientY,cam.z*(ev.deltaY<0?1.12:.89))},{passive:false});
addEventListener('contextmenu',e=>e.preventDefault());

// ---------- render ----------
const land=()=>typeof LAND!=='undefined'&&LAND?LAND:null;
function icon(e,x,y,s){if(KIT)KIT.icon(g,e,x,y,s);else{g.font=Math.round(s*1.3)+'px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#000';g.fillText(GOODS[e]?GOODS[e].e:UIE[e]||e,x,y)}}
const uiScale=()=>Math.min(Math.max(1,.8/cam.z),1.25/cam.z);   // bubbles, bars and floating numbers keep a readable size at every zoom
// A round badge on a short tail whose tip stays on (x,y), a point of its own building, while the badge bobs. n > 1 adds a count.
function bubble(x,y,e,t,dim,n,ent){const s=uiScale(),r=13,cy=-28+Math.sin(t*3+x*.01)*2.4;if(ent){bubX[bubN]=x;bubY[bubN]=y-28*s;bubR[bubN]=(r+5)*s;bubE[bubN++]=ent}g.save();g.translate(x,y);g.scale(s,s);if(dim)g.globalAlpha=.86;
  const ring=KIT?KIT.PAL.trim.wood:'#6b4630',col=dim?'#f1e4c8':'#fffaf0';
  g.fillStyle='rgba(40,24,60,.22)';g.beginPath();g.arc(0,cy+2.5,r+2,0,7);g.fill();
  g.fillStyle=ring;g.beginPath();g.arc(0,cy,r+2,0,7);g.fill();g.beginPath();g.moveTo(-6,cy+r-2);g.lineTo(0,0);g.lineTo(6,cy+r-2);g.fill();
  g.fillStyle=col;g.beginPath();g.arc(0,cy,r,0,7);g.fill();g.beginPath();g.moveTo(-3.4,cy+r-2.5);g.lineTo(0,-4.6);g.lineTo(3.4,cy+r-2.5);g.fill();
  icon(e,0,cy+.5,r*1.2);
  if(n>1){const bx=r-1.5,by=cy-r+2.5;g.globalAlpha=1;g.fillStyle=ring;g.beginPath();g.arc(bx,by,7.4,0,7);g.fill();g.fillStyle='#e4572e';g.beginPath();g.arc(bx,by,6,0,7);g.fill();
    g.fillStyle='#fff';g.font='800 9.5px ui-rounded,system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(n>9?'9+':n,bx,by+.6)}
  g.restore()}
// Where this frame's bubbles are (map pixels), so that a tap on a bubble goes to its own building and not to whatever stands behind it.
const bubX=[],bubY=[],bubR=[],bubE=[];let bubN=0;
function bubAt(sx,sy){const m=toW(sx,sy);for(let i=bubN-1;i>=0;i--){const e=bubE[i];if(Math.hypot(m[0]-bubX[i],m[1]-bubY[i])<=bubR[i]&&E.get(e.id)===e)return e}return null}
function diamond(x,y,w,h,m){m=m||0;g.beginPath();g.moveTo((x-y)*32,(x+y)*16+m);g.lineTo((x+w-y)*32-2*m,(x+w+y)*16);g.lineTo((x+w-y-h)*32,(x+w+y+h)*16-m);g.lineTo((x-y-h)*32+2*m,(x+y+h)*16);g.closePath()}
// the footprint mark used for placing and for the chosen field: a strong fill, a dark line and a bright line over it
function footprint(x,y,w,h,fill,under,edge){diamond(x,y,w,h);g.fillStyle=fill;g.fill();g.lineJoin='round';g.lineWidth=4.6;g.strokeStyle=under;g.stroke();g.lineWidth=2.5;g.strokeStyle=edge;g.stroke()}
const V={x0:0,y0:0,x1:0,y1:0,t:0,now:0,z:1,cost:0,afford:true,slow:0,land:(tx,ty)=>!!S&&landOK(tx,ty),water:(tx,ty)=>isWater(tx,ty),road:(tx,ty)=>isRoad(tx,ty),
  ent:(tx,ty)=>S&&tx>=0&&ty>=0&&tx<MAP&&ty<MAP?E.get(occ[ty*MAP+tx])||null:null,buyable:(cx,cy)=>!!S&&buyable(cx,cy)};
// used only when the land art is missing: flat grass, water and roads, and a price tag on each plot for sale
function plainGround(t){diamond(-9,-9,MAP+18,MAP+18);g.fillStyle='#2c7436';g.fill();
  for(const k in S.land){const[cx,cy]=k.split(',').map(Number);diamond(cx*CH,cy*CH,CH,CH);g.fillStyle='#7dc845';g.fill()}
  for(let x=0;x<MAP;x++){diamond(x,RIV_TOP[x],1,RIV_W[x]);g.fillStyle='#45bfe6';g.fill()}
  for(const e of S.ents)if(e.type==='path'){diamond(e.x,e.y,1,1);g.fillStyle=isWater(e.x,e.y)?'#c98a52':'#858a9c';g.fill()}
  g.textAlign='center';g.textBaseline='middle';g.font='800 15px ui-rounded,system-ui,sans-serif';
  for(let cy=0;cy<MAP/CH;cy++)for(let cx=0;cx<MAP/CH;cx++)if(buyable(cx,cy)){const px=(cx-cy)*CH*32,py=(cx+cy+1)*CH*16+Math.sin(t*2+cx+cy)*3;g.beginPath();g.roundRect(px-44,py-16,88,32,14);g.fillStyle='rgba(255,248,234,.95)';g.fill();g.fillStyle='#4a3424';g.fillText('🪙 '+landCost(),px,py+1)}}

// Slow devices. LOD is 0 on a device that keeps up: every building is drawn live in every frame. When frames take too long it
// rises to 2, 3 or 4: each building with moving parts is then kept as one small picture (its sprite and its moving parts
// together, at screen resolution) which is drawn in every frame but re-made only every LOD-th frame, the buildings taking turns.
let LOD=0,lodHold=0,workAvg=0,compPx=0,NF=0;const COMPMAX=16e6,CS_TIERS=[.5,.75,1,1.25,1.5,2];
function freeComp(R){if(R.cv){compPx-=R.cv.width*R.cv.height;R.cv.width=R.cv.height=0;R.cv=null}}
function compOf(R,sp,dyn,t,n,cs){const d=R.d;
  if(R.cl==null){const m=maskOf(sp);R.cl=Math.min(m.x0-sp.ax,-d.h*32)-14;R.cw=Math.max(m.x1-sp.ax,d.w*32)+14-R.cl;R.ct=Math.min(m.y0-sp.ay,0)-44;R.chh=Math.max(m.y1-sp.ay,(d.w+d.h)*16)+8-R.ct}
  const W=Math.ceil(R.cw*cs),H=Math.ceil(R.chh*cs);let c=R.cv,fresh=false;
  if(!c){if(compPx+W*H>COMPMAX)return null;c=R.cv=document.createElement('canvas');c.width=W;c.height=H;compPx+=W*H;fresh=true}
  else if(c.width!==W||c.height!==H){compPx+=W*H-c.width*c.height;c.width=W;c.height=H;fresh=true}
  if(fresh||(R.cf!==NF&&(NF+R.e.id)%LOD===0)){const q=c.getContext('2d');q.setTransform(1,0,0,1,0,0);if(!fresh)q.clearRect(0,0,W,H);q.save();q.setTransform(cs,0,0,cs,-R.cl*cs,-R.ct*cs);q.lineJoin=q.lineCap='round';
    q.drawImage(sp.c,-sp.ax,-sp.ay,sp.w,sp.h);try{dyn(q,R.e,t,n)}catch(err){oops('ART.'+R.e.type+'.dyn',err)}q.restore();R.cf=NF}
  return c}
let dynMs=0;const WARM={},MAKE_MS=7;
function drawRec(R,u0,u1,t,n){const e=R.e,d=R.d,sp=R.sp,a=ART[e.type],k=(n-(e.born||0))/380,pop=k>=0&&k<1,full=u0===-Infinity&&u1===Infinity;
  let dyn=a&&a.dyn&&!BAD['ART.'+e.type+'.dyn']?a.dyn:null,first=false;
  // what a building's moving parts need (crops, animals) is made the first time they are drawn: only so much of that in one frame
  if(dyn&&!WARM[R.wk]){if(dynMs>MAKE_MS)dyn=null;else first=true}
  R.seen=NF;g.save();
  if(pop){const s=.55+.45*(1-Math.pow(1-k,3))+.14*Math.sin(k*Math.PI);g.translate(R.cx,R.cy);g.scale(s,s);g.translate(-R.cx,-R.cy)}                        // pops in when built or moved
  else if(d.kind==='shop'&&e.q.length){const s=1+.016*Math.sin(t*7+e.id);g.translate(R.cx,R.cy);g.scale(2-s,s);g.translate(-R.cx,-R.cy)}                   // bobs while working
  if(d.kind==='field'&&e.crop&&n>=e.t0+CROPS[e.crop].t*1000){const pu=.5+.5*Math.sin(t*3.4+e.id*1.7);diamond(e.x,e.y,d.w,d.h,-2.5);g.lineJoin='round';         // a ripe field glows round its edge
    g.fillStyle='rgba(84,226,104,'+(.12+.14*pu)+')';g.fill();g.strokeStyle='rgba(58,214,88,'+(.5+.45*pu)+')';g.lineWidth=5.5;g.stroke();g.strokeStyle='rgba(236,255,224,'+(.45+.55*pu)+')';g.lineWidth=1.7;g.stroke()}
  g.translate(R.X,R.Y);
  const es=dpr*cam.z,cv=LOD&&dyn&&!pop&&!first&&es<=2.2?compOf(R,sp,dyn,t,n,CS_TIERS.find(c=>c>=es*.92)||2):null;
  if(cv){if(full)g.drawImage(cv,R.cl,R.ct,R.cw,R.chh);
    else{const a0=Math.max(R.cl,u0*32),a1=Math.min(R.cl+R.cw,u1*32+.5),q=cv.width/R.cw;if(a1>a0)g.drawImage(cv,(a0-R.cl)*q,0,(a1-a0)*q,cv.height,a0,R.ct,a1-a0,R.chh)}}
  else{
    if(full)g.drawImage(sp.c,-sp.ax,-sp.ay,sp.w,sp.h);
    else{const c=sp.c,q=c.width/sp.w,a0=u0===-Infinity?0:Math.max(0,sp.ax+u0*32),a1=u1===Infinity?sp.w:Math.min(sp.w,sp.ax+u1*32+.5);if(a1<=a0){g.restore();return}
      g.drawImage(c,a0*q,0,(a1-a0)*q,c.height,a0-sp.ax,-sp.ay,a1-a0,sp.h);g.beginPath();g.rect(a0-sp.ax,-sp.ay-80,a1-a0,sp.h+160);g.clip()}
    if(dyn){const w0=first?performance.now():0;try{dyn(g,e,t,n)}catch(err){oops('ART.'+e.type+'.dyn',err)}if(first){dynMs+=performance.now()-w0;WARM[R.wk]=1}}}
  if(!pop&&doneAt(e,d,n)){const pu=.5+.5*Math.sin(t*3.4+e.id*1.7);if(!full){const a0=u0===-Infinity?-1e4:u0*32,a1=u1===Infinity?1e4:u1*32+.5;g.beginPath();g.rect(a0,-1e4,a1-a0,2e4);g.clip()}
    g.globalAlpha=.2+.22*pu;g.drawImage(greenOf(sp),-sp.ax,-sp.ay,sp.w,sp.h);g.globalAlpha=1}
  g.restore();drawn.push(R)}
// a workshop with finished goods or a pen with goods to collect gets a green wash that comes and goes
function doneAt(e,d,n){if(d.kind==='shop')return e.rdy.length>0;if(d.kind==='pen'){for(const a of e.a)if(a.t0&&n>=a.t0+d.t*1000)return true}return false}
const GREEN=new WeakMap();
function greenOf(sp){let c=GREEN.get(sp.c);if(c)return c;c=document.createElement('canvas');c.width=sp.c.width;c.height=sp.c.height;const q=c.getContext('2d');q.drawImage(sp.c,0,0);q.globalCompositeOperation='source-atop';q.fillStyle='#46e860';q.fillRect(0,0,c.width,c.height);GREEN.set(sp.c,c);return c}
// a progress bar with what is being made at its left end; close up it also says how long is left
const NEAR=.85,clock=s=>{s=Math.max(0,Math.ceil(s));const h=s/3600|0,m=(s%3600)/60|0,r=s%60;return h?h+':'+String(m).padStart(2,'0')+':'+String(r).padStart(2,'0'):m+':'+String(r).padStart(2,'0')};
function pbar(x,y,p,ic,left){const us=uiScale();g.save();g.translate(x,y);g.scale(us,us);
  g.beginPath();g.roundRect(-16,-5,46,10,5);g.fillStyle='rgba(74,43,34,.88)';g.fill();g.beginPath();g.roundRect(-14,-3,42,6,3);g.fillStyle='#fff3c4';g.fill();if(p>.02){g.beginPath();g.roundRect(-14,-3,Math.max(6,42*p),6,3);g.fillStyle='#ffb52e';g.fill()}
  g.beginPath();g.arc(-21,0,10.5,0,7);g.fillStyle='rgba(74,43,34,.88)';g.fill();g.beginPath();g.arc(-21,0,8.8,0,7);g.fillStyle='#fffaf0';g.fill();icon(ic,-21,.3,10.2);
  if(cam.z>=NEAR){const s=clock(left);g.font='800 10.5px ui-rounded,system-ui,sans-serif';const w=g.measureText(s).width+10;g.beginPath();g.roundRect(7-w/2,7,w,14,7);g.fillStyle='rgba(74,43,34,.88)';g.fill();g.fillStyle='#fffaf0';g.textAlign='center';g.textBaseline='middle';g.fillText(s,7,14.6)}
  g.restore()}
// the screen point a bubble points at: the middle of the roof (a pen or a field has none: a point just above its middle)
function anchorOf(R){if(R.ay!=null)return R.ay;const d=R.d;if(d.kind==='pen'||d.flat)return R.ay=R.cy-9;
  const sp=R.sp||(R.sp=sprOf(R.e.type,R.e.id)),m=maskOf(sp),lx=Math.round((R.cx-R.X+sp.ax)/2);let top=-1;
  for(const dx of[-4,0,4]){const x=lx+dx;if(x<0||x>=m.w)continue;let y=0;while(y<m.h&&!m.a[y*m.w+x])y++;if(y<m.h&&y>top)top=y}       // the lowest of three columns, so a flagpole or a chimney does not count
  return R.ay=top<0?topOf(R):R.Y+top*2-sp.ay+3}
// ripe fields that touch and grow the same crop share one bubble, over the field nearest their middle
let ripeMarks=[],ripeAt=-99;
function ripeGroups(n){const fs=[];for(const e of S.ents)if(e.type==='field'&&e.crop&&n>=e.t0+CROPS[e.crop].t*1000)fs.push(e);const grp=fs.map((_,i)=>i),find=i=>{while(grp[i]!==i)i=grp[i]=grp[grp[i]];return i};
  for(let i=0;i<fs.length;i++)for(let j=i+1;j<fs.length;j++){const a=fs[i],b=fs[j],dx=Math.abs(a.x-b.x),dy=Math.abs(a.y-b.y);if(a.crop===b.crop&&((dx===2&&dy<2)||(dy===2&&dx<2)))grp[find(i)]=find(j)}
  const by=new Map();fs.forEach((e,i)=>{const r=find(i);let o=by.get(r);if(!o)by.set(r,o={l:[],x:0,y:0});o.l.push(e);o.x+=e.x;o.y+=e.y});
  ripeMarks=[];for(const o of by.values()){const mx=o.x/o.l.length,my=o.y/o.l.length;let best=o.l[0],bd=1e9;for(const e of o.l){const q=(e.x-mx)*(e.x-mx)+(e.y-my)*(e.y-my)+(e.x+e.y)*1e-3;if(q<bd){bd=q;best=e}}ripeMarks.push({e:best,n:o.l.length})}}
let redGhost=null;
function redOf(sp){const src=sp.c;if(redGhost&&redGhost.src===src)return redGhost.c;const c=redGhost?redGhost.c:document.createElement('canvas');c.width=src.width;c.height=src.height;
  const q=c.getContext('2d');q.globalCompositeOperation='source-over';q.drawImage(src,0,0);q.globalCompositeOperation='source-atop';q.fillStyle='rgba(232,52,44,.58)';q.fillRect(0,0,c.width,c.height);redGhost={src,c};return c}
const byDepth=(a,b)=>a.d-b.d,pend=[];let warmI=0,zWas=0,zStill=0;
function draw(){const t=performance.now()/1000,n=now(),z=cam.z;
  g.setTransform(dpr,0,0,dpr,0,0);g.globalAlpha=1;g.fillStyle='#2c7436';g.fillRect(0,0,cw,ch);
  if(!S){bubN=0;return}
  NF++;if(z===zWas)zStill++;else{zStill=0;zWas=z}
  if(KIT&&KIT.frame)KIT.frame(dpr*z);
  g.setTransform(dpr*z,0,0,dpr*z,Math.round(dpr*(cw/2-cam.x*z)),Math.round(dpr*(ch/2-cam.y*z)));g.lineJoin=g.lineCap='round';
  const x0=cam.x-cw/2/z,y0=cam.y-ch/2/z,x1=cam.x+cw/2/z,y1=cam.y+ch/2/z,L=land(),mv=ghost&&ghost.move;
  V.x0=x0;V.y0=y0;V.x1=x1;V.y1=y1;V.t=t;V.now=n;V.z=z;V.cost=landCost();V.afford=S.lvl>=landLvl()&&S.coins>=V.cost*.7;V.slow=LOD;
  // 1. the ground
  let ground=false;if(L&&L.drawGround&&!BAD['LAND.drawGround'])try{g.save();L.drawGround(g,V);g.restore();ground=true}catch(err){g.restore();oops('LAND.drawGround',err)}
  if(!ground)plainGround(t);
  // 2. everything that stands up, in one pass sorted by depth
  list.length=0;drawn.length=0;pend.length=0;dynMs=0;let made=0;
  for(const e of S.ents){if(e===mv||(ground&&e.type==='path'))continue;const R=recOf(e),d=R.d;
    if(R.X+d.w*32+110<x0||R.X-d.h*32-70>x1||R.Y+(d.w+d.h)*16+70<y0||R.Y-190>y1)continue;
    if(!R.sp&&!(R.sp=SPR[R.wk]))pend.push(R);for(const p of R.parts)list.push(p)}
  // Pictures are made the first time they are needed, the nearest to the middle of the view first and only for a few
  // milliseconds in one frame; a building whose picture is not ready yet is left out until it is.
  if(pend.length){pend.sort((a,b)=>Math.hypot(a.cx-cam.x,a.cy-cam.y)-Math.hypot(b.cx-cam.x,b.cy-cam.y));
    for(const R of pend){if(!(R.sp=SPR[R.wk])){if(made>MAKE_MS)break;const w0=performance.now();R.sp=sprOf(R.e.type,R.e.id);made+=performance.now()-w0}}}
  const own=list.length;
  if(L&&L.sprites&&!BAD['LAND.sprites'])try{L.sprites(V,list)}catch(err){oops('LAND.sprites',err)}
  for(const l of LIFE)if(l.sprites&&!l.bad)try{l.sprites(V,list)}catch(err){l.bad=1;oops('LIFE.sprites',err)}
  for(let i=list.length-1;i>=own;i--){const it=list[i];if(!it||typeof it.draw!=='function'||!(it.d===it.d)){list[i]=list[list.length-1];list.pop()}}
  list.sort(byDepth);
  for(let i=0;i<list.length;i++){const it=list[i];
    if(it.r){let j=i,u0=it.u0,u1=it.u1;while(j+1<list.length&&list[j+1].r===it.r){j++;u0=Math.min(u0,list[j].u0);u1=Math.max(u1,list[j].u1)}i=j;if(it.r.sp)drawRec(it.r,u0,u1,t,n)}
    else try{it.draw(g)}catch(err){oops('a map sprite',err)}}
  g.globalAlpha=1;
  for(const l of LIFE)if(l.draw&&!l.bad)try{l.draw(g,t)}catch(err){l.bad=1;oops('LIFE.draw',err)}
  // in a frame with time to spare, one picture that is not on screen yet is made ahead: the rest of the town, then the build menu
  if(!made&&!dynMs&&!ptrs.size&&(paused||(NF%8===0&&workAvg<9))){const es=S.ents,ks=BKEYS||(BKEYS=Object.keys(B));for(let k=0;k<40&&warmI<es.length+ks.length;k++,warmI++){const i=warmI,ty=i<es.length?es[i].type:ks[i-es.length],id=i<es.length?es[i].id:0;
      if(ty==='path'&&ground)continue;if(!SPR[sprKey(ty,id)]){sprOf(ty,id);made=1;warmI++;break}}
    if(!made&&warmI>=es.length+ks.length)for(const ty of ks)if(B[ty].cat&&!THUMB[ty]){thumb(ty);made=1;break}}   // then the build menu's small pictures, one in a frame
  // 3. the chosen field, then bubbles and progress
  const us=uiScale();bubN=0;
  if(selField&&!selField.crop&&E.has(selField.id)&&!ghost){const pu=.5+.5*Math.sin(t*4.2);footprint(selField.x,selField.y,2,2,'rgba(255,236,130,'+(.26+.16*pu)+')','rgba(120,74,20,.7)','#fffbe0')}
  FRAME++;for(let i=0;i<drawn.length;i++){const R=drawn[i];if(R.f===FRAME)continue;R.f=FRAME;const e=R.e,d=R.d,k=d.kind;if(k!=='shop'&&k!=='pen'&&k!=='mini'&&k!=='market')continue;const cx=R.cx,ay=anchorOf(R);
    if(k==='shop'){if(e.rdy.length)bubble(cx,ay,e.rdy[0],t,false,e.rdy.length,e);else if(e.q.length){const r=d.rec[e.q[0]],p=Math.max(0,Math.min(1,(n-e.t0)/(r.t*1000)));pbar(cx,ay-10*us,p,r.g,(e.t0+r.t*1000-n)/1000)}}
    else if(k==='pen'){let rdy=0,hun=0;for(const a of e.a){if(!a.t0)hun++;else if(n>=a.t0+d.t*1000)rdy++}
      if(rdy)bubble(cx,ay,d.out,t,false,rdy,e);else{let soon=0;for(const a of e.a)if(a.t0&&(!soon||a.t0<soon))soon=a.t0;const hb=d.feed&&hun;
        if(hb)bubble(cx,ay,'feed',t,!have(d.feed),hun,e);if(soon)pbar(cx,ay+(hb?12:-10)*us,Math.max(0,Math.min(1,(n-soon)/(d.t*1000))),d.out,(soon+d.t*1000-n)/1000)}}
    else if(k==='mini'){const m=MINI[e.type],b=m&&m.bubble&&m.bubble(e);if(b)bubble(cx,ay,b,t,false,0,e)}
    else if(S.orders.some(o=>!o.wait&&canPay(o.items)))bubble(cx,ay,'tick',t,false,0,e)}
  if(cam.z>=NEAR)for(let i=0;i<drawn.length;i++){const R=drawn[i],e=R.e;if(R.g===FRAME||e.type!=='field'||!e.crop||e===mv)continue;R.g=FRAME;const T=CROPS[e.crop].t*1000;if(n<e.t0+T)pbar(R.cx+3*us,R.cy-9,Math.max(0,(n-e.t0)/T),e.crop,(e.t0+T-n)/1000)}
  if(NF-ripeAt>=10||NF<ripeAt){ripeAt=NF;ripeGroups(n)}
  for(const m of ripeMarks){const e=m.e;if(!E.has(e.id)||!e.crop||e===mv)continue;const R=recOf(e);if(R.cx<x0-40||R.cx>x1+40||R.cy<y0-40||R.cy>y1+90)continue;bubble(R.cx,R.cy-9,e.crop,t,false,m.n,e)}
  // 4. the placement ghost: the footprint filled green where it fits and red where it does not, under and round the
  // building, which rises and falls a little and turns red when it does not fit
  if(ghost&&!(roadTool()&&isRoad(ghost.x,ghost.y))){const d=B[ghost.type],sp=sprOf(ghost.type,mv?mv.id:S.nid),ok=canPlace(ghost.type,ghost.x,ghost.y,mv?mv.id:0),X=(ghost.x-ghost.y)*32,Y=(ghost.x+ghost.y)*16,pu=.5+.5*Math.sin(t*3.2);
    const col=ok?'rgba(70,235,96,':'rgba(234,56,46,',under=ok?'rgba(20,84,34,.8)':'rgba(122,14,22,.85)',edge=ok?'#f1ffd9':'#fff1ee';
    footprint(ghost.x,ghost.y,d.w,d.h,col+(.4+.1*pu)+')',under,edge);
    g.globalAlpha=ok?.82:.84;g.drawImage(ok?sp.c:redOf(sp),X-sp.ax,Y-sp.ay-(d.flat?1:3)-2*pu,sp.w,sp.h);g.globalAlpha=1;
    footprint(ghost.x,ghost.y,d.w,d.h,col+(ok?.3+.08*pu:d.flat?.3:.18)+')',under,edge)}
  if(moveMode&&!ghost){g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=2*us;g.setLineDash([6*us,5*us]);g.lineDashOffset=-t*18;FRAME++;for(let i=0;i<drawn.length;i++){const R=drawn[i];if(R.f===FRAME)continue;R.f=FRAME;diamond(R.x,R.y,R.d.w,R.d.h,2);g.stroke()}g.setLineDash([])}
  // 5. effects
  for(const p of sparks){g.globalAlpha=Math.min(1,p.life*3);g.beginPath();g.arc(p.x,p.y,p.r,0,7);g.fillStyle=p.c;g.fill()}g.globalAlpha=1;
  g.font='800 '+Math.round(17*us)+'px ui-rounded,system-ui,sans-serif';g.lineJoin='round';g.textAlign='center';g.textBaseline='middle';
  for(const f of floats){g.globalAlpha=Math.min(1,f.life*2.5);const is=f.ic?21*us:0,w=is?g.measureText(f.s).width:0,fx=f.x-is/2;g.lineWidth=4*us;g.strokeStyle='rgba(74,43,34,.85)';g.strokeText(f.s,fx,f.y);g.fillStyle=f.c;g.fillText(f.s,fx,f.y);
    if(is)icon(f.ic,fx+w/2+is/2+2*us,f.y-us,is/1.64)}g.globalAlpha=1;
  // slow cloud shadows (the land art draws its own)
  if(!ground){g.fillStyle='rgba(29,35,64,.055)';for(let i=0;i<4;i++){const px=((t*11+i*900)%4400)-2200,py=120+i*420;if(px+330<x0||px-330>x1||py+130<y0||py-130>y1)continue;g.beginPath();g.ellipse(px,py,320,120,0,0,7);g.fill()}}
  g.setTransform(dpr,0,0,dpr,0,0);
  if(!VIG||VIG.w!==cw||VIG.h!==ch){const q=g.createRadialGradient(cw/2,ch*.45,Math.min(cw,ch)*.4,cw/2,ch/2,Math.max(cw,ch)*.8);q.addColorStop(0,'rgba(255,240,200,0)');q.addColorStop(1,'rgba(20,30,70,.2)');VIG={w:cw,h:ch,q}}
  g.fillStyle=VIG.q;g.fillRect(0,0,cw,ch);
  for(const c of conf){g.save();g.translate(c.x,c.y);g.rotate(c.rot);g.scale(1,Math.cos(c.rot*2.3));g.globalAlpha=Math.min(1,c.life);g.fillStyle=c.c;g.fillRect(-c.w/2,-c.h/2,c.w,c.h);g.restore()}g.globalAlpha=1;
  // close views: a few of the pictures on screen are re-made sharper, once the view has come to rest
  if(KIT&&KIT.sharpen&&!made&&!dynMs&&!ptrs.size&&zStill>8)KIT.sharpen(4);
  // pictures kept for slow frames are dropped when their building has been out of view for a while, or when frames are quick again
  if(compPx&&NF%90===0)for(const R of REC.values())if(R.cv&&(!LOD||NF-R.seen>90))freeComp(R)}
let last=0,VIG=null,FRAME=0,BKEYS=null;const perf={ms:0,dt:0,n:0,max:0};
function frame(ts){const raw=ts-last,dt=Math.min(.05,raw/1000||0),w0=performance.now();last=ts;
  for(const p of sparks){p.vy+=380*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}sparks=sparks.filter(p=>p.life>0);
  for(const f of floats){f.y-=30*dt;f.life-=dt}floats=floats.filter(f=>f.life>0);
  for(const c of conf){c.vy=Math.min(240,c.vy+300*dt);c.x+=c.vx*dt+Math.sin(c.rot)*20*dt;c.y+=c.vy*dt;c.rot+=c.vr*dt;c.life-=dt}conf=conf.filter(c=>c.life>0&&c.y<ch+40);
  if(S&&!paused)for(const l of LIFE)if(l.update&&!l.bad)try{l.update(dt)}catch(err){l.bad=1;oops('LIFE.update',err)}
  draw();const w=performance.now()-w0;perf.n++;perf.ms+=w;if(raw>0&&raw<1000)perf.dt+=raw;if(w>perf.max)perf.max=w;
  // the governor: a steady run of long frames raises LOD a step, a steady run of short ones lowers it (one-off long frames count little)
  workAvg+=(Math.min(w,40)-workAvg)*.04;lodHold++;
  if(lodHold>50){if(workAvg>10.5&&LOD<4){LOD=LOD?LOD+1:2;lodHold=0}else if(workAvg<4.2&&LOD){LOD=LOD>2?LOD-1:0;lodHold=0}}
  requestAnimationFrame(frame)}
function tick(){if(!S||paused)return;const n=now();let chg=false;
  for(const e of S.ents)if(B[e.type].kind==='shop'&&updShop(e))chg=true;
  S.orders.forEach((o,i)=>{if(o.wait&&n>=o.wait){S.orders[i]=genOrder();chg=true}});
  checkGoal();hud();if(sheet&&!pressing&&(chg||sheet.kind==='shop'||sheet.kind==='orders'))renderSheet();
  if(n-lastSave>4000)save()}
setInterval(tick,400);
addEventListener('visibilitychange',()=>{if(document.hidden)save()});addEventListener('pagehide',save);

// ---------- start screen ----------
let armed=0,hasSave=false;
function showHome(){paused=true;save();$('play').textContent=hasSave?'Continue':'Play';$('newg').style.display=hasSave?'block':'none';$('newg').textContent='New town';armed=0;$('home').classList.add('show')}
function play(){paused=false;hasSave=true;$('home').classList.remove('show');tone(1,.01,'sine',.001);tick();if(moved.length||dry.sold){const m=moved.length,parts=[];if(m)parts.push(m+' '+(m>1?'things were':'thing was')+' moved to dry land');if(dry.sold)parts.push(dry.sold+' '+(dry.sold>1?'were':'was')+' sold back for '+dry.coins+' 🪙');
    toast('The river runs through here now: '+parts.join(', ')+(dry.plots?'. A plot of forest was cleared to make room':''));moved.length=0;dry.sold=0}}
$('play').onclick=play;
$('newg').onclick=()=>{if(!armed){armed=1;$('newg').textContent='Erase this town? Tap again';return}newGame();endModes();closeSheet();$('lvlup').classList.remove('show');centre();play()};
// the starting clearing fills the screen, a little above the middle so the buttons at the bottom hide nothing
function centre(){const p=ISO.toScreen(23.6,23.2);cam.z=Math.max(.62,Math.min(1.3,Math.min(cw/880,ch/700)));cam.x=p.x;cam.y=p.y+(ch>cw?26/cam.z:0);clampCam()}
hasSave=load();if(!hasSave)newGame();setVh();centre();checkGoal();hud();showHome();requestAnimationFrame(frame);
// hooks for tests/drive.py (not used by the game itself)
window.__t={get S(){return S},B,play,tile:(tx,ty)=>{tapTile(tx,ty);hud()},act:(a,v)=>{ACT[a](v);hud()},skip:ms=>{for(const e of S.ents){if(e.t0)e.t0-=ms;if(e.a)for(const a of e.a)if(a.t0)a.t0-=ms}for(const o of S.orders)if(o.wait)o.wait-=ms;tick()},
  info:()=>({coins:S.coins,lvl:S.lvl,xp:S.xp,inv:S.inv,pop:pop(),cap:popCap(),ents:S.ents.length,goal:S.goal,orders:S.orders.filter(o=>!o.wait).length,sheet:sheet&&sheet.kind,ghost:!!ghost}),
  cam,reindex,save,centre,canPlace,lod:v=>{if(v!=null){LOD=v;lodHold=-1e9}return LOD},pick:(sx,sy,any)=>pickAt(sx,sy,any),
  // where a point of the map is on the screen, in CSS px (tile coordinates may be fractional; z is height in px)
  view:(tx,ty,z)=>{const p=ISO.toScreen(tx,ty,z);return ISO.toView(p.x,p.y)},
  look:(tx,ty,z)=>{const p=ISO.toScreen(tx,ty);cam.x=p.x;cam.y=p.y;if(z)cam.z=z;clampCam()},
  order:()=>drawn.map(R=>R.e.id),list:()=>list.map(it=>it.r?{id:it.r.e.id,d:it.d,u0:it.u0,u1:it.u1}:it),
  perf:reset=>{const r={frames:perf.n,work:perf.n?perf.ms/perf.n:0,interval:perf.n?perf.dt/perf.n:0,max:perf.max,sprites:list.length,drawn:drawn.length,lod:LOD,kept:+(compPx/1e6).toFixed(1),sharp:KIT&&KIT.sharpStats?KIT.sharpStats():null};if(reset)perf.n=perf.ms=perf.dt=perf.max=0;return r},
  // a full town for speed tests: every plot owned and n buildings of every kind in rows, with roads between
  stress:n=>{newGame();for(let cy=0;cy<MAP/CH;cy++)for(let cx=0;cx<MAP/CH;cx++)S.land[cx+','+cy]=1;S.lvl=10;S.coins=99999;reindex();
    const types=Object.keys(B).filter(k=>B[k].cat&&k!=='path'),small=types.filter(k=>B[k].w===1),cells=[];let i=0,made=S.ents.filter(e=>e.type!=='path').length;
    for(let y=0;y+4<=MAP;y+=4)for(let x=0;x+4<=MAP;x+=4)cells.push([x,y]);cells.sort((a,b)=>Math.hypot(a[0]-22,a[1]-22)-Math.hypot(b[0]-22,b[1]-22));
    const dress=(e,k)=>{e.born=0;if(e.q&&k%2){e.q=[0];e.t0=now()}if(e.a)for(const a of e.a)a.t0=now()-(k%3)*40000;if(e.type==='field'){e.crop=Object.keys(CROPS)[k%7];e.t0=now()-(k%4)*60000}};
    for(const[x,y]of cells){for(let k=0;k<4;k++)for(const[rx,ry]of[[x+3,y+k],[x+k,y+3]])if(canPlace('path',rx,ry)){add('path',rx,ry);reindex()}
      if(made<n)for(let k=0;k<types.length;k++){const ty=types[(i+k)%types.length];if(canPlace(ty,x,y)){dress(add(ty,x,y),made);reindex();made++;i++;break}}}
    for(let y=0;y<MAP&&made<n;y++)for(let x=0;x<MAP&&made<n;x++)if((x+y)%2===0&&canPlace(small[made%small.length],x,y)){dress(add(small[made%small.length],x,y),made);reindex();made++}
    hud();return made}};
