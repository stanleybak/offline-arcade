'use strict';
const KEY='appletown.save.v1',MAP=48,CH=8;
const $=id=>document.getElementById(id),now=()=>Date.now(),rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0];
const fmt=s=>{s=Math.max(0,Math.ceil(s));const m=s/60|0;return m?m+'m'+(s%60?' '+s%60+'s':''):s+'s'};
const ico=k=>`<span class="ic">${GOODS[k].e}${GOODS[k].b?`<sub>${GOODS[k].b}</sub>`:''}</span>`;
let S=null,E=new Map(),occ=new Int32Array(MAP*MAP),paused=true;
let cam={x:24*TS,y:22*TS,z:1},ghost=null,moveMode=false,tool=null,selField=null,sheet=null,buildTab='farm',pressing=false,lastSave=0;
let floats=[],sparks=[],conf=[];
// Extension points. A side activity registers MINI[type]={open(ent), bubble(ent)} for a building of kind 'mini';
// LIFE holds {update(dt), draw(g,t)} objects drawn on the map after the buildings. Each keeps its saved data in S.mini[name].
const MINI={},LIFE=[];
function openMini(html){$('miniIn').innerHTML=html;$('mini').classList.add('show');return $('miniIn')}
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
  for(const e of S.ents){e.born=0;e.free=1}
  for(let i=0;i<5;i++)S.orders.push({wait:now()+i*5000});
  reindex();save()}
function reindex(){E.clear();occ.fill(0);for(const e of S.ents){E.set(e.id,e);const d=B[e.type];for(let j=0;j<d.h;j++)for(let i=0;i<d.w;i++)occ[(e.y+j)*MAP+e.x+i]=e.id}
  S.ents.sort((a,b)=>{const fa=B[a.type].flat?0:1,fb=B[b.type].flat?0:1;return fa-fb||(a.y+B[a.type].h)-(b.y+B[b.type].h)||a.x-b.x})}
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
  s.nid=Math.max(s.nid,1,...s.ents.map(e=>e.id+1));S=s;reindex();return true}catch(e){if(raw)try{localStorage.setItem(KEY+'.backup',raw)}catch(_){}return false}}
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
function canPlace(t,x,y,ign){const d=B[t];for(let j=0;j<d.h;j++)for(let i=0;i<d.w;i++){if(!landOK(x+i,y+j))return false;const o=occ[(y+j)*MAP+x+i];if(o&&o!==ign)return false}return true}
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
function toast(s){const el=document.createElement('div');el.className='toast';el.innerHTML=s;$('toasts').appendChild(el);while($('toasts').children.length>3)$('toasts').firstChild.remove();setTimeout(()=>el.remove(),2400)}
function float(e,s,c){const d=B[e.type];floats.push({x:(e.x+d.w/2)*TS+rnd(-8,8),y:e.y*TS+rnd(-4,8),s,c:c||'#fff',life:1.3,max:1.3})}
function burst(e,n,col){const d=B[e.type],x=(e.x+d.w/2)*TS,y=(e.y+d.h/2)*TS;for(let i=0;i<n;i++){const a=rnd(0,7),sp=rnd(40,150);sparks.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-70,life:rnd(.4,.8),c:col||'#ffd24d',r:rnd(2,4)})}}
function confetti(n){const w=cw||innerWidth;for(let i=0;i<n;i++)conf.push({x:rnd(0,w),y:rnd(-60,-10),vx:rnd(-60,60),vy:rnd(40,160),rot:rnd(0,7),vr:rnd(-8,8),w:rnd(6,10),h:rnd(4,7),c:pick(['#ffd166','#ff5a76','#79e6d4','#b57aff','#fff','#7fcf62']),life:rnd(2.5,4)})}
function bump(id){const el=$(id);el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump')}
function earn(c,xp,e){if(c){S.coins+=c;bump('pc')}if(xp)addXp(xp);if(e&&c>0)float(e,'+'+c+' 🪙','#ffe07a')}
function addXp(n){S.xp+=n;const ups=[];while(S.xp>=xpNeed(S.lvl)){S.xp-=xpNeed(S.lvl);S.lvl++;ups.push(S.lvl)}if(ups.length)levelUp(ups)}
function levelUp(ups){let rew=0;const u=[];for(const l of ups){rew+=15*l;
  for(const k in CROPS)if(CROPS[k].lvl===l)u.push(GOODS[k].e+' '+GOODS[k].n);
  for(const t in B){const d=B[t];if(d.lvl===l&&d.cat)u.push('🔨 '+d.n);if(d.rec)for(const r of d.rec)if(r.lvl===l)u.push(GOODS[r.g].e+' '+GOODS[r.g].n)}}
  S.coins+=rew;if($('tool').classList.contains('crops'))cropBar();
  $('lut').textContent='Level '+S.lvl+'!';$('lur').innerHTML='Reward: 🪙 '+rew;$('luu').innerHTML=u.length?'<b>New:</b><br>'+u.join('<br>'):'';$('lvlup').classList.add('show');confetti(140);sFan()}
$('luok').onclick=()=>$('lvlup').classList.remove('show');

// ---------- farm actions ----------
const ripe=e=>e.crop&&now()>=e.t0+CROPS[e.crop].t*1000;
function plant(e,c){if(e.crop)return false;const k=CROPS[c];if(S.coins<k.cost){toast('Not enough coins');sBad();return false}S.coins-=k.cost;e.crop=c;e.t0=now();S.stats.planted++;sPop();return true}
function harvest(e){if(!ripe(e))return false;const c=e.crop;if(!give(c,2)){toast('The barn is full: sell or upgrade it');sBad();return false}e.crop=null;S.stats.harvested++;addXp(CROPS[c].xp);float(e,'+2 '+GOODS[c].e);burst(e,6,'#c8f08a');sPop();return true}
function updShop(e){const d=B[e.type];let ch=false;while(e.q.length){const r=d.rec[e.q[0]];if(now()>=e.t0+r.t*1000){for(let i=0;i<(r.out||1);i++)e.rdy.push(r.g);e.q.shift();e.t0+=r.t*1000;ch=true}else break}if(!e.q.length)e.t0=0;return ch}
function collectShop(e){let got=0;while(e.rdy.length){const k=e.rdy[0];if(!give(k,1)){toast('The barn is full: sell or upgrade it');break}e.rdy.shift();S.stats.made[k]=(S.stats.made[k]|0)+1;addXp(Math.max(1,GOODS[k].v/8|0));float(e,'+1 '+GOODS[k].e);got++}if(got){sPop();burst(e,8)}return got}
function make(e,i){const d=B[e.type],r=d.rec[i];if((r.lvl||1)>S.lvl)return;if(e.q.length>=3){toast('The queue is full');return}if(e.rdy.length>=6){toast('Collect what is ready first');return}
  if(!canPay(r.in)){toast('Missing ingredients');sBad();return}for(const k in r.in)take(k,r.in[k]);if(!e.q.length)e.t0=now();e.q.push(i);sPop()}
function penTap(e){const d=B[e.type],n=now();let got=0,fed=0,full=false,left=1e9;
  for(const a of e.a)if(a.t0&&n>=a.t0+d.t*1000){if(give(d.out,1)){a.t0=d.feed?0:n;got++;S.stats.made[d.out]=(S.stats.made[d.out]|0)+1;addXp(Math.max(1,GOODS[d.out].v/8|0))}else full=true}
  if(d.feed)for(const a of e.a)if(!a.t0&&have(d.feed)>0){take(d.feed,1);a.t0=n;fed++}
  for(const a of e.a)if(a.t0)left=Math.min(left,(a.t0+d.t*1000-n)/1000);
  if(got){float(e,'+'+got+' '+GOODS[d.out].e);burst(e,8);sPop()}
  if(full)toast('The barn is full: sell or upgrade it');
  else if(!got&&!fed){if(d.feed&&e.a.some(a=>!a.t0))toast('Needs '+ico(d.feed)+' '+GOODS[d.feed].n+': make it at the Feed mill');else toast(d.n+': '+GOODS[d.out].e+' in '+fmt(left))}
  else if(fed&&!got)toast('Fed! '+GOODS[d.out].e+' in '+fmt(d.t))}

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
function checkGoal(){if(S.goal>=GOALS.length){$('goal').textContent='🏆 All goals done. The town is yours!';return}const q=GOALS[S.goal],v=Math.min(q.n,q.k(S.stats,S,pop()));
  if(v>=q.n){S.goal++;S.coins+=q.r;bump('pc');toast('🎯 Goal done: '+q.t+'  +'+q.r+' 🪙');confetti(60);sFan();const el=$('goal');el.classList.remove('done');void el.offsetWidth;el.classList.add('done');return checkGoal()}
  $('goal').textContent='🎯 '+q.t+(q.n>1?'  ('+v+'/'+q.n+')':'')}

// ---------- hud and sheets ----------
function hud(){$('lvn').textContent=S.lvl;$('xpb').style.width=Math.min(100,100*S.xp/xpNeed(S.lvl))+'%';$('coins').textContent=S.coins;$('pop').textContent=pop()+'/'+popCap();$('stor').textContent=invCount()+'/'+cap();
  let n=0;for(const o of S.orders)if(!o.wait&&canPay(o.items))n++;const b=$('obadge');b.style.display=n?'flex':'none';b.textContent=n;$('moveb').classList.toggle('on',moveMode)}
function openSheet(kind,arg){sheet={kind,arg};hideTool();$('sheet').classList.add('show');renderSheet()}
function closeSheet(){sheet=null;$('sheet').classList.remove('show')}
function renderSheet(){if(!sheet)return;const k=sheet.kind,el=$('sheetIn'),st=el.scrollTop;let h='';
  if(k==='build')h=buildHTML();else if(k==='orders')h=ordersHTML();else if(k==='barn')h=barnHTML();else if(k==='shop'){const e=E.get(sheet.arg);if(!e){closeSheet();return}h=shopHTML(e)}
  else if(k==='land')h=landHTML();else if(k==='hall')h=hallHTML();else if(k==='menu')h=menuHTML();
  el.innerHTML='<button class="x" data-a="close">✕</button>'+h;el.scrollTop=st}
function buildHTML(){let h='<h3>Build</h3><div class="tabs">'+[['farm','Farm'],['town','Town'],['decor','Decor']].map(c=>`<button data-a="tab" data-v="${c[0]}" class="${buildTab===c[0]?'on':''}">${c[1]}</button>`).join('')+'</div><div class="grid">';
  for(const t in B){const d=B[t];if(d.cat!==buildTab)continue;const lock=lockReason(t),c=cost(t);
    const info=d.info||(d.kind==='house'?'+'+d.pop+' people':d.kind==='civic'?'Room for +'+d.cap:d.kind==='shop'?d.rec.map(r=>GOODS[r.g].e).join(''):d.kind==='pen'?d.animal+' → '+GOODS[d.out].e:'');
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
  h+=`<div class="row" style="${i>S.goal?'opacity:.55':''}"><span class="big">${done?'✅':i===S.goal?'🎯':'▫️'}</span><div class="mid"><b>${q.t}</b><small>${done?'Done':v+' / '+q.n} · 🪙 ${q.r}</small></div></div>`});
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
 buyland:()=>{const c=landCost();if(S.coins<c||S.lvl<landLvl())return;S.coins-=c;S.land[sheet.arg]=1;S.stats.land++;addXp(20);closeSheet();confetti(80);sFan();toast('New land cleared!')},
 mute:()=>{S.mute=!S.mute;renderSheet()},
 home:()=>{closeSheet();showHome()},
 crop:v=>{tool=v;if(selField&&!selField.crop)plant(selField,v);selField=null;cropBar()},
 ok:confirmPlace,cancel:()=>{endModes()},remove:removeGhost
};
function onAct(ev){const b=ev.target.closest('[data-a]');if(!b||b.disabled)return;ev.stopPropagation();const f=ACT[b.dataset.a];if(f){f(b.dataset.v);hud()}}
for(const id of['nav','tool','sheet'])$(id).addEventListener('click',onAct);
$('sheet').addEventListener('pointerdown',()=>pressing=true);for(const k of['pointerup','pointercancel'])addEventListener(k,()=>setTimeout(()=>pressing=false,60));

// ---------- tool bar: crops, placing, moving ----------
function showTool(h,crops){const el=$('tool');el.innerHTML=h;el.classList.add('show');el.classList.toggle('crops',!!crops)}
function hideTool(){$('tool').classList.remove('show')}
function endModes(){ghost=null;moveMode=false;tool=null;selField=null;hideTool()}
function cropBar(){let h='';for(const c in CROPS){const k=CROPS[c];if(k.lvl>S.lvl)continue;h+=`<button class="crop ${tool===c?'on':''}" data-a="crop" data-v="${c}">${GOODS[c].e}<small>${k.cost?'🪙'+k.cost:'free'} · ${fmt(k.t)}</small></button>`}
  showTool(h+'<button data-a="cancel">✕</button>',1)}
function startPlace(t){endModes();const d=B[t],cx=Math.round(cam.x/TS-d.w/2),cy=Math.round(cam.y/TS-d.h/2);let best=null;
  // nearest free spot, preferring one with a clear row in front and behind so roofs do not hide the neighbours
  const tall=(x,y)=>{if(x<0||y<0||x>=MAP||y>=MAP)return false;const o=E.get(occ[y*MAP+x]);return!!o&&!B[o.type].flat},roomy=(x,y)=>{for(let i=0;i<d.w;i++)if(tall(x+i,y-1)||tall(x+i,y+d.h))return false;return true};let any=null;
  for(let r=0;r<14&&!best;r++)for(let j=-r;j<=r&&!best;j++)for(let i=-r;i<=r;i++)if(Math.max(Math.abs(i),Math.abs(j))===r&&canPlace(t,cx+i,cy+j)){if(d.flat||roomy(cx+i,cy+j)){best=[cx+i,cy+j];break}any=any||[cx+i,cy+j]}
  best=best||any;if(!best)toast('No room here: move the view, or clear more land');ghost={type:t,x:best?best[0]:cx,y:best?best[1]:cy};placeBar()}
function placeBar(){if(!ghost)return;const d=B[ghost.type];
  if(ghost.move)showTool(`<span>Tap a new spot for the ${d.n}.</span><button class="go" data-a="ok">✓ Move here</button>`+(d.rm?`<button data-a="remove">🗑 Remove</button>`:'')+'<button data-a="cancel">✕</button>');
  else if(d.repeat)showTool(`<span>${d.n} (🪙 ${cost(ghost.type)}): tap the map to place.</span><button class="go" data-a="cancel">Done</button>`);
  else showTool(`<span>Tap the map to choose a spot.</span><button class="go" data-a="ok">✓ Build ${d.n} · 🪙 ${cost(ghost.type)}</button><button data-a="cancel">✕</button>`)}
function confirmPlace(){if(!ghost)return;const t=ghost.type,d=B[t];
  if(ghost.move){const e=ghost.move;if(!canPlace(t,ghost.x,ghost.y,e.id)){toast("It doesn't fit there");sBad();return}e.x=ghost.x;e.y=ghost.y;e.born=now();reindex();ghost=null;sPop();
    showTool('<span>Move mode: tap a building, then tap its new spot.</span><button data-a="cancel">Done</button>');return}
  const l=lockReason(t),c=cost(t);if(l){toast(d.n+': '+l);sBad();if(d.repeat)endModes();return}if(S.coins<c){toast('Not enough coins');sBad();return}
  if(!canPlace(t,ghost.x,ghost.y)){toast("It doesn't fit there");sBad();return}
  S.coins-=c;const e=add(t,ghost.x,ghost.y);reindex();S.stats.built[t]=(S.stats.built[t]|0)+1;if(d.kind!=='decor')addXp(Math.min(40,c/12|0));burst(e,d.flat?4:16,'#fff3c4');tone(300,.12,'triangle',.14,1.6);
  if(d.repeat)placeBar();else{ghost=null;hideTool();if(d.kind==='house')float(e,'+'+d.pop+' 🏠');if(d.kind==='civic')float(e,'Room +'+d.cap)}}
function removeGhost(){if(!ghost||!ghost.move)return;const e=ghost.move,d=B[e.type];if(!d.rm)return;if(e.crop){toast('Harvest it first');return}const back=e.free?0:Math.floor(d.cost/2);S.ents.splice(S.ents.indexOf(e),1);reindex();S.coins+=back;ghost=null;toast(back?'Removed. +'+back+' 🪙':'Removed.');
  showTool('<span>Move mode: tap a building, then tap its new spot.</span><button data-a="cancel">Done</button>')}

// ---------- taps on the map ----------
function entTap(e){const d=B[e.type];
  if(d.kind==='field'){closeSheet();if(ripe(e)){harvest(e);return}if(e.crop){toast(GOODS[e.crop].e+' ready in '+fmt((e.t0+CROPS[e.crop].t*1000-now())/1000));return}selField=e;if(tool)plant(e,tool);cropBar();return}
  endModes();
  if(d.kind==='shop'){updShop(e);collectShop(e);openSheet('shop',e.id)}
  else if(d.kind==='pen'){closeSheet();penTap(e)}
  else if(d.kind==='mini'){closeSheet();if(MINI[e.type])MINI[e.type].open(e);else toast(d.n+': opening soon')}
  else if(d.kind==='barn')openSheet('barn');else if(d.kind==='market')openSheet('orders');else if(d.kind==='hall')openSheet('hall');
  else{closeSheet();toast(d.n+(d.kind==='house'?': home to '+d.pop+' people':d.kind==='civic'?': room for '+d.cap+' more people':''))}}
function tapWorld(wx,wy){const tx=Math.floor(wx/TS),ty=Math.floor(wy/TS);
  if(ghost){const d=B[ghost.type];ghost.x=tx-(d.w>>1);ghost.y=ty-(d.h>>1);if(d.repeat&&!ghost.move)confirmPlace();return}
  if(tx<0||ty<0||tx>=MAP||ty>=MAP)return;
  if(!landOK(tx,ty)){const cx=tx/CH|0,cy=ty/CH|0;if(buyable(cx,cy)){endModes();openSheet('land',cx+','+cy)}return}
  const e=E.get(occ[ty*MAP+tx]);
  if(moveMode){if(e){ghost={type:e.type,x:e.x,y:e.y,move:e};placeBar()}return}
  if(e)entTap(e);else{closeSheet();endModes()}}

// ---------- input ----------
const cv=$('c'),g=cv.getContext('2d');let cw=0,ch=0,dpr=1,GP=null,FP=null;
function fit(){const b=document.body,w=b.clientWidth,h=b.clientHeight,d=Math.min(2.5,window.devicePixelRatio||1);if(w===cw&&h===ch&&d===dpr&&GP)return;dpr=d;cw=w;ch=h;cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr);GP=grassPat(g);FP=forestPat(g)}
// The page is sized from the visible area. Some phones report the wrong height at launch and only correct it after a
// rotation, so measure again a few times after start and whenever the view changes.
function setVh(){const v=window.visualViewport,h=Math.round(v?v.height:innerHeight);document.documentElement.style.setProperty('--vh',h+'px');window.scrollTo(0,0);fit()}
for(const k of['resize','orientationchange','pageshow','fullscreenchange','webkitfullscreenchange'])addEventListener(k,()=>{setVh();setTimeout(setVh,250);setTimeout(setVh,800)});
if(window.visualViewport)visualViewport.addEventListener('resize',setVh);
for(const ms of[0,100,400,1000,2500,5000])setTimeout(setVh,ms);
const fsRoot=document.documentElement,fsOn=()=>document.fullscreenElement||document.webkitFullscreenElement;
if(!(fsRoot.requestFullscreen||fsRoot.webkitRequestFullscreen))$('fs').style.display='none';
$('fs').onclick=()=>{try{if(fsOn())(document.exitFullscreen||document.webkitExitFullscreen).call(document);else{const p=(fsRoot.requestFullscreen||fsRoot.webkitRequestFullscreen).call(fsRoot,{navigationUI:'hide'});if(p&&p.catch)p.catch(()=>{})}}catch(e){}};

const toW=(sx,sy)=>[(sx-cw/2)/cam.z+cam.x,(sy-ch/2)/cam.z+cam.y];
function clampCam(){cam.z=Math.max(.4,Math.min(2.4,cam.z));cam.x=Math.max(-4*TS,Math.min((MAP+4)*TS,cam.x));cam.y=Math.max(-4*TS,Math.min((MAP+4)*TS,cam.y))}
const ptrs=new Map();let drag=null,pinch=null;
function entAtScreen(sx,sy){const[wx,wy]=toW(sx,sy),tx=Math.floor(wx/TS),ty=Math.floor(wy/TS);if(tx<0||ty<0||tx>=MAP||ty>=MAP)return null;return E.get(occ[ty*MAP+tx])||null}
function paint(sx,sy){if(drag.fail)return;const e=entAtScreen(sx,sy);if(!e||e.type!=='field')return;if(drag.paint==='harvest'){if(ripe(e)&&!harvest(e))drag.fail=true}else if(!e.crop&&tool&&!plant(e,tool))drag.fail=true}
cv.addEventListener('pointerdown',ev=>{if(paused)return;try{cv.setPointerCapture(ev.pointerId)}catch(_){}ptrs.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  if(ptrs.size===1){drag={x:ev.clientX,y:ev.clientY,cx:cam.x,cy:cam.y,moved:false,paint:null};const e=entAtScreen(ev.clientX,ev.clientY);
    if(e&&e.type==='field'&&!ghost&&!moveMode){if(ripe(e))drag.paint='harvest';else if(!e.crop&&tool)drag.paint='plant'}}
  else if(ptrs.size===2){const p=[...ptrs.values()];pinch={d:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),z:cam.z};drag=null}});
cv.addEventListener('pointermove',ev=>{if(!ptrs.has(ev.pointerId))return;ptrs.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  if(pinch&&ptrs.size>=2){const p=[...ptrs.values()];cam.z=pinch.z*Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)/pinch.d;clampCam();return}
  if(!drag)return;const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)>9){drag.moved=true;if(drag.paint)paint(drag.x,drag.y)}
  if(drag.moved){if(drag.paint){paint(ev.clientX,ev.clientY);hud()}else{cam.x=drag.cx-dx/cam.z;cam.y=drag.cy-dy/cam.z;clampCam()}}});
function pup(ev){if(!ptrs.has(ev.pointerId))return;ptrs.delete(ev.pointerId);if(ptrs.size<2)pinch=null;if(drag&&!drag.moved&&ev.type==='pointerup'){const[wx,wy]=toW(ev.clientX,ev.clientY);tapWorld(wx,wy);hud()}if(!ptrs.size)drag=null}
cv.addEventListener('pointerup',pup);cv.addEventListener('pointercancel',pup);
cv.addEventListener('wheel',ev=>{ev.preventDefault();cam.z*=ev.deltaY<0?1.12:.89;clampCam()},{passive:false});
addEventListener('contextmenu',e=>e.preventDefault());

// ---------- render ----------
function bubble(x,y,e,t,dim){const by=y-22+Math.sin(t*3+x*.01)*3;g.beginPath();g.arc(x,by+2,17,0,7);g.fillStyle='rgba(0,0,0,.18)';g.fill();g.beginPath();g.arc(x,by,16,0,7);g.moveTo(x-6,by+13);g.lineTo(x,by+23);g.lineTo(x+6,by+13);g.fillStyle=dim?'#f1e4c8':'#fff';g.fill();g.globalAlpha=dim?.75:1;em(g,e,x,by,19);g.globalAlpha=1}
function drawEnt(e,t,n){const d=B[e.type],sp=spr(e.type),x=e.x*TS,y=e.y*TS,W=d.w*TS,H=d.h*TS,k=(n-(e.born||0))/380,pop=k<1;
  if(pop){const s=.55+.45*(1-Math.pow(1-k,3))+.14*Math.sin(k*Math.PI);g.save();g.translate(x+W/2,y+H);g.scale(s,s);g.translate(-(x+W/2),-(y+H))}
  if(e.type==='path'){const P=(tx,ty)=>{const o=tx>=0&&ty>=0&&tx<MAP&&ty<MAP&&E.get(occ[ty*MAP+tx]);return o&&o.type==='path'},ps=pathSpr((P(e.x,e.y-1)?1:0)|(P(e.x+1,e.y)?2:0)|(P(e.x,e.y+1)?4:0)|(P(e.x-1,e.y)?8:0));g.drawImage(ps.c,x-ps.ox,y-ps.oy,ps.w,ps.h)}
  else if(d.kind==='shop'&&e.q.length&&!pop){const s=1+.018*Math.sin(t*7);g.save();g.translate(x+W/2,y+H);g.scale(2-s,s);g.translate(-(x+W/2),-(y+H));g.drawImage(sp.c,x-sp.ox,y-sp.oy,sp.w,sp.h);g.restore()}
  else g.drawImage(sp.c,x-sp.ox,y-sp.oy,sp.w,sp.h);
  if(d.kind==='field'&&e.crop){const c=CROPS[e.crop],p=Math.min(1,(n-e.t0)/(c.t*1000));
    for(let j=0;j<3;j++)for(let i=0;i<3;i++){const px=x+18+i*30,py=y+27+j*27;
      g.beginPath();g.ellipse(px,py+1,5+5*p,2.2,0,0,7);g.fillStyle='rgba(40,20,5,.25)';g.fill();
      if(p>=1){const sw=Math.sin(t*2+i+j)*.07;g.save();g.translate(px,py);g.rotate(sw);em(g,GOODS[e.crop].e,0,-10,22);g.restore();if(((t*1.5+i*1.3+j*2.1)%3)<.35){g.fillStyle='rgba(255,255,255,.9)';g.beginPath();g.arc(px+6,py-17,1.8,0,7);g.fill()}}
      else{const h=5+15*p,sw=Math.sin(t*2+i+j)*1.2*p;g.strokeStyle='#3f8f3a';g.lineWidth=1.6;g.beginPath();g.moveTo(px,py);g.quadraticCurveTo(px,py-h*.5,px+sw,py-h);g.stroke();
        for(const s of[-1,1]){g.beginPath();g.ellipse(px+sw*.6+s*(2.5+4*p),py-h*.55-s*1,2.2+3.6*p,1.3+1.3*p,s*-.55,0,7);g.fillStyle=s<0?'#5fb74a':'#78c95c';g.fill()}
        if(p>.5){g.beginPath();g.ellipse(px+sw,py-h,2+2*p,1.6+1.6*p,0,0,7);g.fillStyle='#8fd66a';g.fill()}}}}
  else if(d.kind==='pen'){const pos=[[.62,.42],[.86,.5],[.6,.8],[.86,.86]];e.a.forEach((a,i)=>{const rdy=a.t0&&n>=a.t0+d.t*1000,busy=a.t0&&!rdy,px=x+W*pos[i][0],py=y+H*pos[i][1]-(busy?Math.abs(Math.sin(t*3+i*1.7))*3:0);
    g.beginPath();g.ellipse(px,y+H*pos[i][1]+3,9,3.2,0,0,7);g.fillStyle='rgba(20,45,20,.22)';g.fill();g.globalAlpha=a.t0?1:.5;em(g,d.animal,px,py-7,d.h>2?25:21);g.globalAlpha=1;if(rdy)em(g,GOODS[d.out].e,px+10,py+1,12)})}
  else if(e.type==='mill'){const hx=x+W/2,hy=y-18;g.save();g.translate(hx,hy);g.rotate(t*(e.q.length?2.2:.35));for(let i=0;i<4;i++){g.rotate(Math.PI/2);g.fillStyle='#6b4a2b';g.fillRect(-1.8,0,3.6,44);g.fillStyle='rgba(255,250,235,.95)';g.fillRect(2.5,10,13,32);g.strokeStyle='rgba(107,74,43,.7)';g.lineWidth=1;g.strokeRect(2.5,10,13,32);for(let k=1;k<4;k++){g.beginPath();g.moveTo(2.5,10+k*8);g.lineTo(15.5,10+k*8);g.stroke()}}g.restore();g.beginPath();g.arc(hx,hy,5.5,0,7);g.fillStyle='#5a4028';g.fill();g.beginPath();g.arc(hx-1,hy-1,2,0,7);g.fillStyle='#b58a5a';g.fill()}
  if(d.kind==='shop'&&e.q.length&&HS[e.type]&&HS[e.type].chim)for(let i=0;i<3;i++){const ph=(t*.45+i/3)%1;g.beginPath();g.arc(x+W*.74+6+Math.sin(ph*5+i)*4,y-22-ph*30,4+ph*7,0,7);g.fillStyle=`rgba(255,255,255,${.5*(1-ph)})`;g.fill()}
  if(pop)g.restore()}
function draw(){const t=performance.now()/1000,n=now(),z=cam.z;
  g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#245c33';g.fillRect(0,0,cw,ch);
  g.setTransform(dpr*z,0,0,dpr*z,dpr*(cw/2-cam.x*z),dpr*(ch/2-cam.y*z));
  const[x0,y0]=toW(0,0),[x1,y1]=toW(cw,ch);
  g.fillStyle=FP;g.fillRect(x0-2,y0-2,x1-x0+4,y1-y0+4);
  if(!S)return;
  const C=CH*TS;g.fillStyle=GP;for(const k in S.land){const[cx,cy]=k.split(',').map(Number);g.fillRect(cx*C,cy*C,C+.5,C+.5)}
  // soft edge where the clearing meets the forest
  {const bs=bush(),put=(px,py)=>{if(px>x0-40&&px<x1+40&&py>y0-40&&py<y1+60)g.drawImage(bs.c,px-TS/2-bs.ox,py-TS-bs.oy+14,bs.w,bs.h)};
   for(const k in S.land){const[cx,cy]=k.split(',').map(Number);
    if(!S.land[cx+','+(cy-1)]){g.fillStyle='rgba(15,50,25,.3)';g.fillRect(cx*C,cy*C,C,10);for(let i=0;i<C;i+=24)put(cx*C+i+12,cy*C+8+((i/24)%2)*4)}
    if(!S.land[(cx-1)+','+cy]){g.fillStyle='rgba(15,50,25,.22)';g.fillRect(cx*C,cy*C,8,C);for(let i=0;i<C;i+=26)put(cx*C+4,cy*C+i+20)}
    if(!S.land[(cx+1)+','+cy]){g.fillStyle='rgba(15,50,25,.22)';g.fillRect(cx*C+C-8,cy*C,8,C);for(let i=0;i<C;i+=26)put(cx*C+C-4,cy*C+i+20)}}}
  // plots that can be bought
  g.textAlign='center';g.textBaseline='middle';
  for(let cy=0;cy<MAP/CH;cy++)for(let cx=0;cx<MAP/CH;cx++)if(buyable(cx,cy)){const px=cx*C+C/2,py=cy*C+C/2+Math.sin(t*2+cx+cy)*3;rr(g,px-50,py-17,100,34,14,'rgba(255,248,234,.95)');em(g,'🪧',px-32,py,18);g.fillStyle='#4a3424';g.font='800 15px ui-rounded,system-ui,sans-serif';g.fillText('🪙 '+landCost(),px+10,py+1)}
  const vis=e=>{const d=B[e.type];return(e.x+d.w)*TS>x0-20&&e.x*TS<x1+20&&(e.y+d.h)*TS>y0-20&&e.y*TS<y1+70};
  for(const e of S.ents){if(ghost&&ghost.move===e)continue;if(vis(e))drawEnt(e,t,n)}
  {const bs=bush();for(const k in S.land){const[cx,cy]=k.split(',').map(Number);if(!S.land[cx+','+(cy+1)])for(let i=0;i<C;i+=24){const px=cx*C+i+12,py=cy*C+C+6+((i/24)%2)*4;if(px>x0-40&&px<x1+40&&py>y0-40&&py<y1+60)g.drawImage(bs.c,px-TS/2-bs.ox,py-TS-bs.oy+14,bs.w,bs.h)}}}
  for(const l of LIFE)if(l.draw)l.draw(g,t);
  // bubbles and progress
  for(const e of S.ents){if(!vis(e)||(ghost&&ghost.move===e))continue;const d=B[e.type],cx=(e.x+d.w/2)*TS,top=e.y*TS-8;
    if(d.kind==='shop'){if(e.rdy.length)bubble(cx,top,GOODS[e.rdy[0]].e,t);else if(e.q.length){const r=d.rec[e.q[0]],p=Math.min(1,(n-e.t0)/(r.t*1000));rr(g,cx-22,top-4,44,8,4,'rgba(74,52,36,.75)');rr(g,cx-20,top-2,40*p,4,2,'#ffd24d')}}
    else if(d.kind==='pen'){if(e.a.some(a=>a.t0&&n>=a.t0+d.t*1000))bubble(cx,top,GOODS[d.out].e,t);else if(d.feed&&e.a.some(a=>!a.t0))bubble(cx,top,'🥣',t,!have(d.feed))}
    else if(d.kind==='mini'){const m=MINI[e.type],b=m&&m.bubble&&m.bubble(e);if(b)bubble(cx,top,b,t)}
    else if(d.kind==='market'){if(S.orders.some(o=>!o.wait&&canPay(o.items)))bubble(cx,top,'✅',t)}}
  if(ghost){const d=B[ghost.type],sp=spr(ghost.type),ok=canPlace(ghost.type,ghost.x,ghost.y,ghost.move?ghost.move.id:0),x=ghost.x*TS,y=ghost.y*TS;
    rr(g,x+1,y+1,d.w*TS-2,d.h*TS-2,8,ok?'rgba(120,230,110,.5)':'rgba(240,80,70,.5)');g.globalAlpha=.8;g.drawImage(sp.c,x-sp.ox,y-sp.oy-4+Math.sin(t*5)*2,sp.w,sp.h);g.globalAlpha=1}
  if(moveMode&&!ghost){g.strokeStyle='rgba(255,255,255,.8)';g.lineWidth=2;g.setLineDash([6,5]);g.lineDashOffset=-t*18;for(const e of S.ents){const d=B[e.type];if(d.flat&&e.type==='path')continue;if(vis(e))g.strokeRect(e.x*TS+2,e.y*TS+2,d.w*TS-4,d.h*TS-4)}g.setLineDash([])}
  for(const p of sparks){g.globalAlpha=Math.min(1,p.life*3);g.beginPath();g.arc(p.x,p.y,p.r,0,7);g.fillStyle=p.c;g.fill()}g.globalAlpha=1;
  g.font='800 17px ui-rounded,system-ui,sans-serif';g.lineJoin='round';
  for(const f of floats){g.globalAlpha=Math.min(1,f.life*2.5);g.lineWidth=4;g.strokeStyle='rgba(74,52,36,.85)';g.strokeText(f.s,f.x,f.y);g.fillStyle=f.c;g.fillText(f.s,f.x,f.y)}g.globalAlpha=1;
  // slow cloud shadows
  g.fillStyle='rgba(20,40,60,.06)';for(let i=0;i<4;i++){const px=((t*9+i*620)%(MAP*TS+800))-400,py=300+i*520;g.beginPath();g.ellipse(px,py,260,120,0,0,7);g.fill()}
  g.setTransform(dpr,0,0,dpr,0,0);
  if(!VIG||VIG.w!==cw||VIG.h!==ch){const q=g.createRadialGradient(cw/2,ch*.45,Math.min(cw,ch)*.35,cw/2,ch/2,Math.max(cw,ch)*.78);q.addColorStop(0,'rgba(255,240,200,.05)');q.addColorStop(1,'rgba(10,40,30,.34)');VIG={w:cw,h:ch,q}}
  g.fillStyle=VIG.q;g.fillRect(0,0,cw,ch);
  for(const c of conf){g.save();g.translate(c.x,c.y);g.rotate(c.rot);g.scale(1,Math.cos(c.rot*2.3));g.globalAlpha=Math.min(1,c.life);g.fillStyle=c.c;g.fillRect(-c.w/2,-c.h/2,c.w,c.h);g.restore()}g.globalAlpha=1}
let last=0,VIG=null;
function frame(ts){const dt=Math.min(.05,(ts-last)/1000||0);last=ts;
  for(const p of sparks){p.vy+=380*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}sparks=sparks.filter(p=>p.life>0);
  for(const f of floats){f.y-=30*dt;f.life-=dt}floats=floats.filter(f=>f.life>0);
  for(const c of conf){c.vy=Math.min(240,c.vy+300*dt);c.x+=c.vx*dt+Math.sin(c.rot)*20*dt;c.y+=c.vy*dt;c.rot+=c.vr*dt;c.life-=dt}conf=conf.filter(c=>c.life>0&&c.y<ch+40);
  if(S&&!paused)for(const l of LIFE)if(l.update)l.update(dt);
  draw();requestAnimationFrame(frame)}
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
function play(){paused=false;hasSave=true;$('home').classList.remove('show');tone(1,.01,'sine',.001);tick()}
$('play').onclick=play;
$('newg').onclick=()=>{if(!armed){armed=1;$('newg').textContent='Erase this town? Tap again';return}newGame();endModes();closeSheet();centre();play()};
function centre(){cam.x=23.5*TS;cam.y=21.5*TS;cam.z=Math.max(.5,Math.min(1.3,Math.min(cw,ch*.8)/(14.5*TS)))}
hasSave=load();if(!hasSave)newGame();setVh();centre();checkGoal();hud();showHome();requestAnimationFrame(frame);
// hook for tests/drive.py (not used by the game itself)
window.__t={get S(){return S},B,play,tile:(tx,ty)=>{tapWorld((tx+.5)*TS,(ty+.5)*TS);hud()},act:(a,v)=>{ACT[a](v);hud()},skip:ms=>{for(const e of S.ents){if(e.t0)e.t0-=ms;if(e.a)for(const a of e.a)if(a.t0)a.t0-=ms}for(const o of S.orders)if(o.wait)o.wait-=ms;tick()},
  info:()=>({coins:S.coins,lvl:S.lvl,xp:S.xp,inv:S.inv,pop:pop(),cap:popCap(),ents:S.ents.length,goal:S.goal,orders:S.orders.filter(o=>!o.wait).length,sheet:sheet&&sheet.kind,ghost:!!ghost})};
