'use strict';
// The Dig site: a side activity. Every delivered order earns one pick; each pick uncovers one tile of a buried layer.
// Empty tiles show how many steps (up, down, left, right) lie between them and the nearest treasure tile still buried.
// Saved data lives in S.mini.dig: {seen, bank, spent, depth, g:{w,h,open[],tr[{k,c[],f}]}, cleared, found, coins}.
(()=>{
const GW=6,GH=7,BANK=30;
// base coin value v, cells as [x,y] offsets (one of several outlines is chosen, then turned or flipped at random)
const FINDS={
 coin:{e:'🪙',n:'Old coin',v:8,s:[[[0,0]]]},
 pot:{e:'🏺',n:'Clay pot',v:14,s:[[[0,0],[1,0]]]},
 bone:{e:'🦴',n:'Fossil',v:24,s:[[[0,0],[1,0],[2,0]],[[0,0],[1,0],[1,1]]]},
 gem:{e:'💎',n:'Gem',v:32,s:[[[0,0],[1,0],[0,1],[1,1]]]},
 box:{e:'🧰',n:'Strongbox',v:45,s:[[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]]]}
};
const setFor=d=>d<3?['gem','bone','pot','coin','coin']:d<6?['box','gem','bone','pot','coin']:['box','gem','bone','pot','coin','coin'];
const mult=d=>Math.min(1.6,1+.04*(d-1));
const worth=(k,d)=>Math.round(FINDS[k].v*mult(d));
const bonus=d=>Math.min(30,10+2*d);
const SOIL=[['#b07a45','#5a3a20'],['#c2694a','#5e2c1e'],['#c9a75c','#6b5226'],['#8d8f9a','#3d3f4a'],['#8a6aa8','#3a2a4e']];
const soil=d=>SOIL[(d-1)%SOIL.length];

function D(){const m=S.mini||(S.mini={});let d=m.dig;
  if(!d)d=m.dig={seen:0,bank:0,spent:0,depth:1,g:null,cleared:0,found:0,coins:0};
  const del=S.stats.delivered|0;if(del>d.seen)d.bank=Math.min(BANK,d.bank+del-d.seen);d.seen=del;
  if(!d.g)d.g=gen(d.depth);return d}
function gen(depth){for(;;){const used=new Set(),tr=[];let ok=true;
  for(const k of setFor(depth)){let base=pick(FINDS[k].s).map(c=>c.slice());
    if(Math.random()<.5)base=base.map(c=>[c[1],c[0]]);if(Math.random()<.5){const mx=Math.max(...base.map(c=>c[0]));base=base.map(c=>[mx-c[0],c[1]])}
    if(Math.random()<.5){const my=Math.max(...base.map(c=>c[1]));base=base.map(c=>[c[0],my-c[1]])}
    const w=Math.max(...base.map(c=>c[0]))+1,h=Math.max(...base.map(c=>c[1]))+1;let put=null;
    for(let n=0;n<80&&!put;n++){const x=Math.random()*(GW-w+1)|0,y=Math.random()*(GH-h+1)|0,c=base.map(b=>(y+b[1])*GW+x+b[0]);if(c.every(i=>!used.has(i)))put=c}
    if(!put){ok=false;break}put.forEach(i=>used.add(i));tr.push({k,c:put,f:0})}
  if(ok)return{w:GW,h:GH,open:new Array(GW*GH).fill(0),tr}}}
const trAt=(g,i)=>g.tr.find(t=>t.c.includes(i));
function steps(g,i){let best=99;const x=i%g.w,y=i/g.w|0;for(const t of g.tr)for(const c of t.c)if(!g.open[c])best=Math.min(best,Math.abs(c%g.w-x)+Math.abs((c/g.w|0)-y));return best}

// ---------- panel ----------
const css=document.createElement('style');css.textContent=`
.dg{margin:-10px -12px -8px;position:relative;text-align:center;touch-action:pan-y}
.dg-top{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.dg-top h2{flex:1;text-align:left;margin:0;font-size:21px;line-height:1.05}.dg-top h2 small{display:block;font-size:12px;font-weight:800;opacity:.7}
.dg-pk{background:#fff;border-radius:999px;padding:0 12px;height:40px;display:flex;align-items:center;gap:4px;font-weight:900;font-size:17px;box-shadow:0 2px 0 rgba(74,52,36,.2)}
.dg-pk.no{animation:dgshake .35s;color:#c0392b}
.dg-x{width:40px;height:40px;border-radius:50%;background:#f1e4c8;font-size:16px;font-weight:800}
.dg-leg{display:flex;gap:4px;justify-content:center;flex-wrap:wrap;margin-bottom:8px}
.dg-leg span{background:#fff;border-radius:10px;padding:3px 6px;font-size:12px;font-weight:800;display:flex;align-items:center;gap:3px;box-shadow:0 2px 0 rgba(74,52,36,.12)}
.dg-leg span b{font-size:16px}.dg-leg i{font-size:15px}.dg-leg span.f{background:#dff3d2;color:#3d8b34}.dg-leg i{font-style:normal;opacity:.6;letter-spacing:-1px}
.dg-wrap{position:relative}
.dg-grid{display:grid;grid-template-columns:repeat(${GW},1fr);gap:4px;padding:7px;border-radius:16px;background:var(--pit);box-shadow:inset 0 3px 0 rgba(0,0,0,.25)}
.dg-t{position:relative;aspect-ratio:1;min-width:0;padding:0;border-radius:9px;font-size:20px;font-weight:900;display:grid;place-items:center;line-height:1;
 background:radial-gradient(circle at 24% 30%,rgba(255,255,255,.22) 0 2px,transparent 3px),radial-gradient(circle at 70% 64%,rgba(0,0,0,.16) 0 2.5px,transparent 3.5px),radial-gradient(circle at 44% 80%,rgba(255,255,255,.14) 0 1.5px,transparent 2.5px),var(--dirt);
 box-shadow:inset 0 -4px 0 rgba(0,0,0,.2),inset 0 2px 0 rgba(255,255,255,.22)}
.dg-t:nth-child(3n){background-position:6px 3px}.dg-t:nth-child(4n+1){background-position:-5px -4px}
.dg-t:active{transform:scale(.94)}
.dg-t.o{background:rgba(0,0,0,.28);box-shadow:inset 0 3px 0 rgba(0,0,0,.25);color:#9fd0f5}
.dg-t.o.h1{color:#ff6a4d;background:rgba(255,90,50,.3)}.dg-t.o.h2{color:#ffab3d;background:rgba(255,160,40,.2)}.dg-t.o.h3{color:#ffe07a;background:rgba(255,220,100,.1)}
.dg-t.p{background:rgba(0,0,0,.28);box-shadow:inset 0 0 0 2px rgba(255,224,122,.55)}.dg-t.p span{opacity:.6;filter:grayscale(.7)}
.dg-t.f{background:linear-gradient(160deg,#fff3b8,#f2b93b);box-shadow:inset 0 -3px 0 rgba(150,90,0,.3)}
.dg-t.f span{animation:dgfound .6s cubic-bezier(.2,1.6,.4,1)}
.dg-t.f::after{content:'✨';position:absolute;top:-3px;right:-2px;font-size:13px;animation:dgtw 1.6s infinite}
.dg-t.brk{animation:dgbrk .28s}
.dg-t u{position:absolute;left:50%;top:50%;width:7px;height:7px;margin:-3px;border-radius:2px;background:var(--dirt);pointer-events:none;animation:dgcr .5s forwards;z-index:2}
.dg-fl{position:absolute;transform:translate(-50%,-50%);font-weight:900;font-size:19px;color:#fff;text-shadow:0 2px 0 #4a3424,0 0 6px #4a3424;pointer-events:none;white-space:nowrap;animation:dgfl 1.3s forwards;z-index:3}
.dg-msg{min-height:34px;margin-top:8px;font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center;line-height:1.25}
.dg-win{position:absolute;inset:0;border-radius:16px;background:rgba(40,28,16,.62);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#fff8ea;padding:14px;z-index:4;animation:dgin .35s}
.dg-win b{font-size:26px;text-shadow:0 2px 0 #4a3424}.dg-win em{font-style:normal;font-size:44px;animation:dgfound .7s cubic-bezier(.2,1.6,.4,1)}.dg-win p{margin:0;font-weight:800;font-size:15px}
.dg-win .cta{max-width:230px}
.dg-win s{position:absolute;text-decoration:none;font-size:18px;pointer-events:none;animation:dgsp 1.1s forwards}
@keyframes dgbrk{0%{transform:scale(1.15) rotate(-4deg)}50%{transform:scale(.86) rotate(3deg)}}
@keyframes dgcr{to{transform:translate(var(--x),var(--y)) rotate(200deg);opacity:0}}
@keyframes dgfound{0%{transform:scale(.3) rotate(-25deg)}60%{transform:scale(1.35)}}
@keyframes dgtw{0%,100%{transform:scale(.5);opacity:.3}50%{transform:scale(1.1);opacity:1}}
@keyframes dgfl{0%{opacity:0;margin-top:6px}15%{opacity:1}100%{opacity:0;margin-top:-44px}}
@keyframes dgshake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
@keyframes dgin{from{opacity:0}}
@keyframes dgsp{0%{transform:scale(.2);opacity:1}100%{transform:translate(var(--x),var(--y)) scale(1.3);opacity:0}}
`;document.head.appendChild(css);

let root=null;
const q=s=>root&&root.querySelector(s);
function cellHTML(g,i){if(!g.open[i])return['','' ];const t=trAt(g,i);if(t)return[t.f?'f':'p','<span>'+FINDS[t.k].e+'</span>'];const n=steps(g,i);return['o'+(n<4?' h'+n:''),n<99?''+n:'']}
function paintCell(g,i,anim){const b=root.querySelector('[data-i="'+i+'"]');if(!b)return;const[c,h]=cellHTML(g,i);b.className='dg-t '+c+(anim?' brk':'');b.innerHTML=h;return b}
function paintTop(d){q('.dg-pk b').textContent=d.bank;q('.dg-top small').textContent='Layer '+d.depth;
  q('.dg-leg').innerHTML=d.g.tr.map(t=>`<span class="${t.f?'f':''}"><b>${FINDS[t.k].e}</b>${t.f?'✓':'<i>'+'▪'.repeat(t.c.length)+'</i>'} ${worth(t.k,d.depth)}🪙</span>`).join('')}
function msg(h){const m=q('.dg-msg');if(m)m.innerHTML=h}
function idle(d){msg(d.bank?'A number counts the steps to the nearest buried treasure tile.':'No picks left. Deliver an order to earn one.')}
function render(){const d=D(),g=d.g,[dirt,pit]=soil(d.depth);let h='';
  for(let i=0;i<g.w*g.h;i++){const[c,x]=cellHTML(g,i);h+=`<button class="dg-t ${c}" data-i="${i}">${x}</button>`}
  root.innerHTML=`<div class="dg-top"><h2>Dig site<small></small></h2><div class="dg-pk">⛏️ <b></b></div><button class="dg-x" data-x="1">✕</button></div>
   <div class="dg-leg"></div><div class="dg-wrap"><div class="dg-grid" style="--dirt:${dirt};--pit:${pit}">${h}</div></div><div class="dg-msg"></div>`;
  paintTop(d);idle(d);if(d.cleared)win(d,false)}
function floatAt(cells,g,text){const w=q('.dg-wrap'),gr=q('.dg-grid');if(!w)return;let x=0,y=0;for(const c of cells){x+=c%g.w+.5;y+=(c/g.w|0)+.5}
  const el=document.createElement('div');el.className='dg-fl';el.textContent=text;el.style.left=(7+(gr.clientWidth-14)*x/cells.length/g.w)+'px';el.style.top=(7+(gr.clientHeight-14)*y/cells.length/g.h)+'px';w.appendChild(el);setTimeout(()=>el.remove(),1300)}
function win(d,fresh){const w=q('.dg-wrap');if(!w||w.querySelector('.dg-win'))return;const el=document.createElement('div');el.className='dg-win';
  el.innerHTML=`<em>🏆</em><b>Layer ${d.depth} cleared!</b><p>${fresh?'Bonus +'+bonus(d.depth)+' 🪙 · ':''}Every treasure found.</p><button class="cta" data-next="1">Dig deeper ⬇️</button>`;
  if(fresh)for(let i=0;i<14;i++){const s=document.createElement('s');s.textContent=pick(['✨','⭐','💫']);s.style.left=rnd(20,80)+'%';s.style.top=rnd(20,70)+'%';s.style.setProperty('--x',rnd(-90,90)+'px');s.style.setProperty('--y',rnd(-110,60)+'px');s.style.animationDelay=rnd(0,.5)+'s';el.appendChild(s)}
  w.appendChild(el);msg('Deeper layers hide a little more.')}
function dig(i){const d=D(),g=d.g;if(d.cleared||g.open[i])return;
  if(d.bank<1){sBad();const p=q('.dg-pk');p.classList.remove('no');void p.offsetWidth;p.classList.add('no');idle(d);return}
  d.bank--;d.spent++;g.open[i]=1;const t=trAt(g,i),b=paintCell(g,i,true);
  for(let n=0;n<6;n++){const u=document.createElement('u');u.style.setProperty('--x',rnd(-26,26)+'px');u.style.setProperty('--y',rnd(-30,22)+'px');b.appendChild(u);setTimeout(()=>u.remove(),500)}
  if(!t){tone(150+rnd(0,30),.09,'triangle',.13,.6);idle(d)}
  else if(t.c.every(c=>g.open[c])){t.f=1;const c=worth(t.k,d.depth);d.found++;d.coins+=c;earn(c,t.c.length);for(const k of t.c)paintCell(g,k,k===i);floatAt(t.c,g,'+'+c+' 🪙');sCoin();
    msg('<span>You dug up '+FINDS[t.k].e+' <b>'+FINDS[t.k].n+'</b>: +'+c+' 🪙</span>')}
  else{tone(660,.08,'triangle',.12,1.5);tone(990,.1,'sine',.08,1,.06);msg('Something is buried here… keep digging around it.')}
  for(let k=0;k<g.open.length;k++)if(g.open[k]&&k!==i&&!trAt(g,k))paintCell(g,k,false);   // the step counts change as tiles come out
  if(g.tr.every(x=>x.f)){d.cleared=1;const bo=bonus(d.depth);d.coins+=bo;earn(bo,Math.min(15,5+d.depth));setTimeout(()=>{if(root&&root.isConnected&&D().cleared){win(D(),true);confetti(90);sFan()}},450)}
  paintTop(d);hud();save()}
function deeper(){const d=D();if(!d.cleared)return;d.depth++;d.cleared=0;d.g=gen(d.depth);sPop();save();render()}

MINI.dig={
 open(){const el=openMini('<div class="dg"></div>');root=el.firstChild;
  root.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.x){root=null;closeMini()}else if(b.dataset.next)deeper();else if(b.dataset.i!=null)dig(+b.dataset.i)});
  render()},
 bubble(){if(!S)return null;const d=D();return d.bank>0?'⛏️':null}
};

// ---------- picture on the map ----------
ART.dig=()=>mk(3,2,26,(g,W,H)=>{
  rr(g,2,6,W-4,H-8,16,'#dcc48e');g.fillStyle='rgba(150,110,60,.25)';for(let i=0;i<22;i++){g.beginPath();g.arc(8+(i*47)%(W-16),12+(i*29)%(H-20),1.6,0,7);g.fill()}
  // rope fence
  g.fillStyle='#8a5f36';for(const[x,y]of[[8,12],[W-8,12],[8,H-8],[W-8,H-8]])g.fillRect(x-2,y-7,4,9);g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=1.5;g.strokeRect(8,8,W-16,H-20);
  // pit with a spoil rim and two steps of darker earth
  const px=W*.6,py=H*.56;
  g.beginPath();g.ellipse(px,py+3,50,30,0,0,7);g.fillStyle='#b98a55';g.fill();g.beginPath();g.ellipse(px,py+1,48,28,0,0,7);g.fillStyle='#caa06a';g.fill();
  g.beginPath();g.ellipse(px,py+2,40,22,0,0,7);g.fillStyle='#7a4e2c';g.fill();g.beginPath();g.ellipse(px,py+6,32,15,0,0,7);g.fillStyle='#5a3820';g.fill();g.beginPath();g.ellipse(px+2,py+9,22,9,0,0,7);g.fillStyle='#3f2614';g.fill();
  em(g,'🦴',px-14,py+9,9);em(g,'💎',px+15,py+11,8);
  // ladder
  g.strokeStyle='#e6b97c';g.lineWidth=2.5;g.beginPath();g.moveTo(px-30,py-12);g.lineTo(px-22,py+12);g.moveTo(px-21,py-14);g.lineTo(px-13,py+10);g.stroke();g.lineWidth=2;g.beginPath();for(let i=0;i<4;i++){g.moveTo(px-28.5+i*2.4,py-8+i*6);g.lineTo(px-19.5+i*2.4,py-10+i*6)}g.stroke();
  // hoist: three legs, a rope and a bucket
  const ax=px+8,ay=-20;g.strokeStyle='#8a5f36';g.lineWidth=4;g.beginPath();g.moveTo(ax,ay);g.lineTo(px-20,py-20);g.moveTo(ax,ay);g.lineTo(px+44,py-8);g.moveTo(ax,ay);g.lineTo(px+12,py-26);g.stroke();
  g.strokeStyle='#f4efe6';g.lineWidth=1.5;g.beginPath();g.moveTo(ax,ay+4);g.lineTo(ax,py-12);g.stroke();
  g.fillStyle='#8d97a3';g.beginPath();g.moveTo(ax-7,py-12);g.lineTo(ax+7,py-12);g.lineTo(ax+5,py-1);g.lineTo(ax-5,py-1);g.closePath();g.fill();g.fillStyle='#6b4526';g.beginPath();g.ellipse(ax,py-12,7,2.5,0,0,7);g.fill();
  g.beginPath();g.arc(ax,ay,4.5,0,7);g.fillStyle='#5a4028';g.fill();
  // tent
  const tx=28,tb=H-16,tt=6;g.beginPath();g.ellipse(tx,tb,26,6,0,0,7);g.fillStyle='rgba(20,40,20,.22)';g.fill();
  g.beginPath();g.moveTo(tx,tt);g.lineTo(tx+24,tb);g.lineTo(tx-24,tb);g.closePath();g.fillStyle='#f4efe6';g.fill();g.save();g.clip();g.fillStyle='#e4574f';for(let i=-3;i<4;i+=2)g.fillRect(tx+i*7-3.5,tt,7,tb-tt);
  g.fillStyle='rgba(255,255,255,.18)';g.fillRect(tx-24,tt,24,tb-tt);g.restore();
  g.beginPath();g.moveTo(tx,tt+22);g.lineTo(tx+8,tb);g.lineTo(tx-8,tb);g.closePath();g.fillStyle='#5a2a22';g.fill();
  g.fillStyle='#8a5f36';g.fillRect(tx-1,tt-9,2,10);g.beginPath();g.moveTo(tx+1,tt-9);g.lineTo(tx+11,tt-6);g.lineTo(tx+1,tt-3);g.closePath();g.fillStyle='#ffd24d';g.fill();
  em(g,'⛏️',W-18,H-16,13)});
if(typeof SPRC!=='undefined')delete SPRC.dig;if(typeof THUMB!=='undefined')delete THUMB.dig;
})();
