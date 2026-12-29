'use strict';
// The idle hint: a bouncing arrow over the next thing to tap for the goal in hand. It waits a few seconds
// the first time a kind of step comes up and much longer after the player has done that step once.
(function(){
const FIRST=3500,LATER=20000;
const st=document.createElement('style');
st.textContent='#hintp{position:fixed;left:0;top:0;width:0;height:0;z-index:9;pointer-events:none;display:none}#hintp.on{display:block}'+
 '#hintp b{position:absolute;left:-23px;top:-58px;width:46px;height:54px;animation:hintb .7s ease-in-out infinite alternate;filter:drop-shadow(0 4px 3px rgba(40,24,10,.45))}'+
 '#hintp u{position:absolute;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%;border:4px solid #ffd24a;animation:hintr 1.4s ease-out infinite}'+
 '@keyframes hintb{from{transform:translateY(-12px)}to{transform:translateY(0)}}@keyframes hintr{from{transform:scale(.35);opacity:1}to{transform:scale(1.25);opacity:0}}'+
 '@media(prefers-reduced-motion:reduce){#hintp b,#hintp u{animation:none}}';
document.head.appendChild(st);
const el=document.createElement('div');el.id='hintp';el.setAttribute('aria-hidden','true');
el.innerHTML='<u></u><b><svg viewBox="0 0 46 54" width="46" height="54"><path d="M15 4h16v24h11L23 50 4 28h11z" fill="#ffd24a" stroke="#7a4a12" stroke-width="3.5" stroke-linejoin="round"/><path d="M19.500 8v22" stroke="#fff6c8" stroke-width="3" stroke-linecap="round" fill="none"/></svg></b>';
document.body.appendChild(el);
const q=s=>document.querySelector(s),seen=()=>S.hs||(S.hs={});
const ents=t=>S.ents.filter(e=>e.type===t),payable=()=>S.orders.some(o=>!o.wait&&canPay(o.items));
function near(list){let best=null,bd=1e18;for(const e of list){const R=recOf(e),d=(R.cx-cam.x)*(R.cx-cam.x)+(R.cy-cam.y)*(R.cy-cam.y);if(d<bd){bd=d;best=e}}return best}
const cropBarOn=()=>{const t=q('#tool');return t.classList.contains('show')&&t.classList.contains('crops')};
// What to point at for a goal: {k: the kind of step, el: a button} or {k, e: something on the map} or {k, w: a spot on the map}.
function res(kind,arg,depth){
  if(depth>3)return null;
  if(kind==='plant'){const fs=ents('field'),empty=fs.filter(e=>!e.crop);
    if(!empty.length){const r=fs.filter(ripe);return r.length?(sheet?null:{k:'harvest',e:near(r)}):fs.length?null:res('build','field',depth+1)}
    if(sheet||ghost)return null;
    if(cropBarOn()&&tool!==arg){const b=q('#tool [data-a="crop"][data-v="'+arg+'"]');return b?{k:'crop',el:b}:null}
    return{k:'field',e:near(empty)}}
  if(kind==='harvest'){const fs=ents('field'),r=fs.filter(ripe);if(r.length)return sheet||ghost?null:{k:'harvest',e:near(r)};return fs.some(e=>e.crop)?null:res('plant','wheat',depth+1)}
  if(kind==='build'){const d=B[arg];if(!d||lockReason(arg))return null;
    if(ghost)return ghost.type===arg&&!ghost.move&&!d.repeat&&canPlace(arg,ghost.x,ghost.y)?{k:'ok',el:q('#tool [data-a="ok"]')}:null;
    if(S.coins<cost(arg))return sheet?null:res('earn',0,depth+1);
    if(sheet&&sheet.kind==='build')return buildTab!==d.cat?{k:'tab',el:q('#sheet [data-a="tab"][data-v="'+d.cat+'"]')}:{k:'card',el:q('#sheet [data-a="place"][data-v="'+arg+'"]')};
    return sheet?null:{k:'nav:build',el:q('#nav [data-a="build"]')}}
  if(kind==='earn')return payable()?res('deliver',0,depth+1):res('harvest',0,depth+1);
  if(kind==='make'){let type=null,ri=-1;for(const t in B){const i=(B[t].rec||[]).findIndex(r=>r.g===arg);if(i>=0){type=t;ri=i;break}}
    if(!type)return null;const e=ents(type)[0];if(!e)return res('build',type,depth+1);
    const r=B[type].rec[ri];if((r.lvl||1)>S.lvl)return null;const can=canPay(r.in)&&e.q.length<3&&e.rdy.length<6;
    if(sheet&&sheet.kind==='shop'&&sheet.arg===e.id)return e.rdy.length?{k:'collect',el:q('#sheet [data-a="collect"]')}:can?{k:'make',el:q('#sheet [data-a="make"][data-v="'+ri+'"]')}:null;
    if(sheet||ghost)return null;
    if(e.rdy.length||can)return{k:'shop',e};
    if(e.q.length)return null;
    for(const k in r.in)if(have(k)<r.in[k])return CROPS[k]?res('plant',k,depth+1):res('make',k,depth+1);
    return null}
  if(kind==='deliver'){const ok=payable();
    if(sheet&&sheet.kind==='orders')return ok?{k:'deliver',el:q('#sheet [data-a="deliver"]:not([disabled])')}:null;
    if(sheet||ghost)return null;
    return ok||!seen()['nav:orders']?{k:'nav:orders',el:q('#nav [data-a="orders"]')}:null}
  if(kind==='pen'){const e=ents(arg)[0];if(!e)return res('build',arg,depth+1);if(sheet||ghost)return null;const d=B[arg],n=now();
    const rdy=e.a.some(a=>a.t0&&n>=a.t0+d.t*1000),hungry=d.feed&&e.a.some(a=>!a.t0);
    if(rdy||(hungry&&have(d.feed)>0))return{k:'pen',e};
    return hungry?res('make',d.feed,depth+1):null}
  if(kind==='pop'){let t=null;for(const k in B)if(B[k].kind==='house'&&!lockReason(k))t=k;return t&&pop()+B[t].pop<=popCap()?res('build',t,depth+1):null}
  if(kind==='land'){if(S.lvl<landLvl())return null;if(S.coins<landCost())return sheet?null:res('earn',0,depth+1);
    if(sheet&&sheet.kind==='land')return{k:'buyland',el:q('#sheet [data-a="buyland"]')};
    if(sheet||ghost)return null;let best=null,bd=1e18;
    for(let cy=0;cy<MAP/CH;cy++)for(let cx=0;cx<MAP/CH;cx++)if(buyable(cx,cy)){const px=(cx-cy)*CH*32,py=(cx+cy+1)*CH*16,d=(px-cam.x)*(px-cam.x)+(py-cam.y)*(py-cam.y);if(d<bd){bd=d;best=[px,py]}}
    return best?{k:'land',w:best}:null}
  return null}
function step(){
  if(typeof S==='undefined'||!S||paused||moveMode||S.goal>=GOALS.length||q('.ov.show'))return null;
  const h=GOALS[S.goal].h;if(!h)return null;let s=null;try{s=res(h[0],h[1],0)}catch(err){s=null}
  return s&&(s.el||s.e||s.w)?s:null}
// Where on the screen the step is: the top middle of a button, or the top of a thing on the map.
function spot(s){
  if(s.el){if(!s.el.isConnected)return null;const r=s.el.getBoundingClientRect();if(!r.width)return null;return{x:r.left+r.width/2,y:r.top+4,r:Math.min(r.width,r.height)/2,dom:1}}
  let wx,wy;if(s.e){const R=recOf(s.e);wx=R.cx;wy=Math.min(R.cy-10,anchorOf(R)+18)}else{wx=s.w[0];wy=s.w[1]-12}
  return{x:cw/2+(wx-cam.x)*cam.z,y:ch/2+(wy-cam.y)*cam.z,r:34*cam.z}}
let cur=null,key='',lastIn=performance.now(),on=false;
function hide(){if(on){on=false;el.classList.remove('on')}}
function place(){
  if(!on||!cur)return;let p=spot(cur);if(!p){const s=step();if(s&&s.k===key){cur=s;p=spot(s)}}   // a panel that redraws itself replaces its buttons: find the new one
  if(!p){hide();return}
  const x=Math.max(30,Math.min(cw-30,p.x)),y=Math.max(96,Math.min(ch-(p.dom?6:96),p.y)),off=Math.hypot(p.x-x,p.y-y)>24;
  el.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) rotate('+(off?Math.atan2(p.y-y,p.x-x)*180/Math.PI-90:0).toFixed(1)+'deg)';
  el.firstChild.style.display=off?'none':'';requestAnimationFrame(place)}
// A tap on the thing pointed at (or where it would be) counts as having learnt that step.
addEventListener('pointerdown',ev=>{lastIn=performance.now();
  if(cur){const p=spot(cur);if(p&&(cur.el?cur.el.contains(ev.target):Math.hypot(ev.clientX-p.x,ev.clientY-p.y-20*cam.z)<70*cam.z))seen()[cur.k]=1}
  hide()},true);
for(const n of['wheel','keydown'])addEventListener(n,()=>{lastIn=performance.now();hide()},true);
setInterval(()=>{
  const s=step(),k=s?s.k:'';if(k!==key){key=k;hide()}cur=s;
  if(!s){hide();return}
  if(!on&&performance.now()-lastIn>=(seen()[k]?LATER:FIRST)){on=true;el.classList.add('on');place()}
},300);
window.HINT={step:()=>{const s=step();return s?s.k:''},on:()=>on,spot:()=>cur&&spot(cur),times:{FIRST,LATER}};
})();
