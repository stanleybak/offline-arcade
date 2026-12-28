'use strict';
// Puzzle hut: a short produce-matching puzzle played inside the town. Swap two neighbouring crates to line up
// three or more of a kind. Four in a group leaves a basket (clears a row or a column, along the way you push it);
// five or more leaves a bee (gathers every crate of one kind). Each round has a goal and a move limit.
// One play is earned for every 2 orders delivered, banked up to 5. Saved data lives in S.mini.puzzle.
(()=>{
const W=7,H=8,N=W*H,BASKET=10,BEE=11,PER=2,BANK=5,PAD=6;
const KIND=['wheat','corn','carrot','strawberry','tomato','pumpkin'];
const TILE=[['#f8e9b0','#d6b95c'],['#c8eaa8','#84b95a'],['#ffd6b2','#e2985a'],['#ffc9d8','#e287a2'],['#c9e5f9','#7cb0d4'],['#ddcff6','#a28cd3']];
const SPEC={[BASKET]:['#7fd8c6','#3f9d8b','🧺'],[BEE]:['#ffb24a','#cf7d14','🐝']};
const emoOf=k=>GOODS[KIND[k]].e;
const rowOf=i=>i/W|0,colOf=i=>i%W;
const adj=(a,b)=>{const d=Math.abs(a-b);return d===W||(d===1&&rowOf(a)===rowOf(b))};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};

// ---------- saved data ----------
function P(){const m=S.mini||(S.mini={}),p=m.puzzle||(m.puzzle={used:0,wins:0,lost:0,best:0,round:null,next:null,owed:null});
  const earned=Math.floor((S.stats.delivered|0)/PER);if(p.used>earned)p.used=earned;if(earned-p.used>BANK)p.used=earned-BANK;return p}
const plays=()=>Math.floor((S.stats.delivered|0)/PER)-P().used;
const toNext=()=>PER-(S.stats.delivered|0)%PER;
const reward=()=>({c:25+5*S.lvl,x:5+S.lvl});
function payOwed(ent){const p=P();if(!p.owed)return;const o=p.owed;p.owed=null;earn(o.c,o.x,ent);hud()}

// ---------- rules (no drawing in here) ----------
function lineAt(g,i){const v=g[i];if(!(v>=0&&v<10))return false;const r=rowOf(i),c=colOf(i);let n=1,x;
  for(x=c-1;x>=0&&g[r*W+x]===v;x--)n++;for(x=c+1;x<W&&g[r*W+x]===v;x++)n++;if(n>=3)return true;
  n=1;for(x=r-1;x>=0&&g[x*W+c]===v;x--)n++;for(x=r+1;x<H&&g[x*W+c]===v;x++)n++;return n>=3}
function groups(g){const m=new Uint8Array(N);
  for(let r=0;r<H;r++)for(let c=0;c<W;){const v=g[r*W+c];let e=c+1;while(e<W&&g[r*W+e]===v)e++;if(v>=0&&v<10&&e-c>=3)for(let x=c;x<e;x++)m[r*W+x]=1;c=e}
  for(let c=0;c<W;c++)for(let r=0;r<H;){const v=g[r*W+c];let e=r+1;while(e<H&&g[e*W+c]===v)e++;if(v>=0&&v<10&&e-r>=3)for(let x=r;x<e;x++)m[x*W+c]=1;r=e}
  const out=[];for(let i=0;i<N;i++)if(m[i]===1){const v=g[i],cells=[],st=[i];m[i]=2;
    while(st.length){const j=st.pop();cells.push(j);const r=rowOf(j),c=colOf(j);
      for(const k of[c>0?j-1:-1,c<W-1?j+1:-1,r>0?j-W:-1,r<H-1?j+W:-1])if(k>=0&&m[k]===1&&g[k]===v){m[k]=2;st.push(k)}}
    cells.sort((a,b)=>a-b);out.push(cells)}
  return out}
function legalMoves(g){const out=[];for(let i=0;i<N;i++)for(const j of[colOf(i)<W-1?i+1:-1,i+W<N?i+W:-1]){if(j<0)continue;const a=g[i],b=g[j];
    if(a>=10||b>=10){out.push([i,j]);continue}if(a===b)continue;g[i]=b;g[j]=a;if(lineAt(g,i)||lineAt(g,j))out.push([i,j]);g[i]=a;g[j]=b}
  return out}
function freshGrid(kinds){for(;;){const g=[];for(let i=0;i<N;i++){let v;do v=pick(kinds);while((colOf(i)>1&&g[i-1]===v&&g[i-2]===v)||(i>=2*W&&g[i-W]===v&&g[i-2*W]===v));g.push(v)}
  if(legalMoves(g).length)return g}}
// difficulty rises slowly with rounds won: more to collect, a sixth kind on the board from the 4th round, and from the 8th round every other round has three goals
function makeSpec(w,o){o=o||{};const nk=o.nk||(w<3?5:6),ks=shuffle([0,1,2,3,4,5]).slice(0,nk).sort(),ng=o.ng||(w<6||w%2===0?2:3),moves=o.moves||18;
  const each=o.each||(nk===5?18+2*w:ng===2?11+Math.min(5,(w-3)>>1):12+Math.min(4,(w-7)>>2)),want=shuffle(ks.slice()).slice(0,ng),d=pick([0,1,2]);
  return{kinds:ks,moves,goals:want.map((k,i)=>({k,n:each+(i===0?d:i===1?-d:0)}))}}
function nextSpec(p){return p.next||(p.next=makeSpec(p.wins))}
function newRound(p){const s=nextSpec(p);p.next=null;p.used++;
  return p.round={grid:freshGrid(s.kinds),kinds:s.kinds,goals:s.goals.map(q=>({k:q.k,n:q.n,got:0})),moves:s.moves,total:s.moves,score:0,over:null}}
function mostCommon(g,skip,not){const n=[0,0,0,0,0,0];for(let i=0;i<N;i++)if(g[i]>=0&&g[i]<10&&!skip.has(i)&&!not.has(g[i]))n[g[i]]++;let b=-1;for(let k=0;k<6;k++)if(n[k]&&(b<0||n[k]>n[b]))b=k;return b}
function blast(g,q,fx){const clear=new Set(),done=new Set(),used=new Set();
  while(q.length){const s=q.shift();if(done.has(s.i))continue;done.add(s.i);clear.add(s.i);let cells=[];
    if(s.v===BASKET){const r=rowOf(s.i),c=colOf(s.i);if(s.dir==='h')for(let x=0;x<W;x++)cells.push(r*W+x);else for(let y=0;y<H;y++)cells.push(y*W+c);fx.push({k:'line',i:s.i,dir:s.dir})}
    else{const kind=s.kind!==undefined&&!used.has(s.kind)?s.kind:mostCommon(g,clear,used);if(kind>=0){used.add(kind);for(let i=0;i<N;i++)if(g[i]===kind)cells.push(i)}fx.push({k:'bee',i:s.i,cells:cells.slice()})}
    for(const c of cells){if(g[c]>=10&&!done.has(c))q.push({i:c,v:g[c],dir:s.dir==='h'?'v':'h'});clear.add(c)}}
  return clear}
function doClear(R,cells,spawn,fx,chain,steps){const g=R.grid,list=[...cells],vals=[];let n=0;
  for(const i of list){const v=g[i];vals.push(v);if(v>=0&&v<10){n++;for(const q of R.goals)if(q.k===v)q.got++}g[i]=-1}
  for(const s of spawn)g[s.i]=s.v;R.score+=n*10*chain;
  steps.push({t:'clear',cells:list,vals,spawn,fx,chain,pts:n*10*chain,gots:R.goals.map(q=>q.got),score:R.score})}
function fall(g,kinds){const mv=[],nw=[];for(let c=0;c<W;c++){let w=H-1;
    for(let r=H-1;r>=0;r--){const i=r*W+c;if(g[i]!==-1){const t=w*W+c;if(t!==i){g[t]=g[i];g[i]=-1;mv.push([i,t])}w--}}
    const n=w+1;for(let r=w;r>=0;r--){const v=pick(kinds);g[r*W+c]=v;nw.push({i:r*W+c,v,from:r-n})}}
  return{t:'fall',mv,nw}}
function reshuffle(R){const g=R.grid;for(let n=0;n<400;n++){const perm=shuffle([...Array(N).keys()]),h=perm.map(i=>g[i]);
    if(!groups(h).length&&legalMoves(h).length){for(let i=0;i<N;i++)g[i]=h[i];return{t:'shuffle',perm}}}
  const h=freshGrid(R.kinds);for(let i=0;i<N;i++)g[i]=h[i];return{t:'shuffle',grid:h}}
// Plays the swap a<->b on round R. Returns null when the swap is not allowed, else the list of steps to animate.
function playMove(R,a,b){const g=R.grid;if(R.over||!adj(a,b))return null;const va=g[a],vb=g[b],sp=va>=10||vb>=10;g[a]=vb;g[b]=va;
  if(!sp&&!lineAt(g,a)&&!lineAt(g,b)){g[a]=va;g[b]=vb;return null}
  const steps=[{t:'swap',a,b,moves:--R.moves}];let chain=0;
  if(sp){const dir=rowOf(a)===rowOf(b)?'h':'v',q=[],fx=[];
    if(va>=10)q.push({i:b,v:va,dir,kind:vb<10?vb:undefined});
    if(vb>=10)q.push({i:a,v:vb,dir:va===BASKET&&vb===BASKET?(dir==='h'?'v':'h'):dir,kind:va<10?va:undefined});
    chain=1;doClear(R,blast(g,q,fx),[],fx,chain,steps);steps.push(fall(g,R.kinds))}
  for(;;){const gs=groups(g);if(!gs.length)break;chain++;const cells=new Set(),spawn=[];
    for(const c of gs){for(const i of c)cells.add(i);if(c.length>=4)spawn.push({i:chain===1&&c.includes(b)?b:chain===1&&c.includes(a)?a:c[c.length>>1],v:c.length>=5?BEE:BASKET})}
    doClear(R,cells,spawn,[],chain,steps);steps.push(fall(g,R.kinds))}
  if(R.goals.every(q=>q.got>=q.n))R.over='win';else if(R.moves<=0)R.over='lose';else if(!legalMoves(g).length)steps.push(reshuffle(R));
  return steps}
function settle(p,R){p.round=null;p.best=Math.max(p.best|0,R.score);if(R.over==='win'){p.wins++;p.owed=reward();R.rew=p.owed}else p.lost++}
// a simple player for tests and for tuning the difficulty: tries every legal move on a copy and keeps the best
function bestMove(R){let best=null,bs=-1;for(const m of legalMoves(R.grid)){const C=JSON.parse(JSON.stringify(R)),left=q=>Math.max(0,q.n-q.got);
    const before=C.goals.reduce((s,q)=>s+left(q),0);playMove(C,m[0],m[1]);const sc=(before-C.goals.reduce((s,q)=>s+left(q),0))*100+(C.score-R.score)/10+Math.random();
    if(sc>bs){bs=sc;best=m}}return best}

// ---------- the panel ----------
const CSS=`
.pz{width:min(calc(100vw - 60px),440px);margin:-12px -14px;text-align:center;touch-action:none}
.pz-top{display:flex;align-items:center;gap:8px;height:36px;margin-bottom:6px}
.pz-top b{font-size:18px;flex:1;text-align:left;white-space:nowrap}
.pz-plays{background:#f1e4c8;border-radius:999px;padding:4px 10px;font-size:13px;font-weight:800;white-space:nowrap}
.pz-x{width:36px;height:36px;border-radius:50%;background:#f1e4c8;font-size:16px;font-weight:800;flex:none}
.pz-bar{display:flex;align-items:stretch;gap:6px;margin-bottom:8px;min-height:46px}
.pz-goals{flex:1;display:flex;gap:6px;align-items:center;justify-content:flex-start;flex-wrap:wrap}
.pz-chip{background:#fff;border-radius:12px;padding:4px 9px 4px 6px;font-size:14px;font-weight:800;box-shadow:0 2px 0 rgba(74,52,36,.18);white-space:nowrap;display:inline-flex;align-items:center;gap:3px}
.pz-chip i{font-style:normal;font-size:20px;line-height:1}
.pz-chip.done{background:#dff3d2;color:#2f7a2a}
.pz-chip.hit{animation:pzhit .28s}
@keyframes pzhit{40%{transform:scale(1.16)}}
.pz-moves{background:#4a3424;color:#fff8ea;border-radius:12px;min-width:58px;padding:2px 8px;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.05}
.pz-moves b{font-size:21px}.pz-moves small{font-size:10px;font-weight:800;letter-spacing:.04em}
.pz-moves.low{background:#c0392b}
.pz-wrap{position:relative;display:flex;justify-content:center}
.pz-wrap canvas{display:block;touch-action:none;border-radius:16px}
.pz-card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(92%,300px);background:#fff8ea;border-radius:20px;padding:16px 16px 14px;box-shadow:0 10px 30px rgba(0,0,0,.4);animation:pzrise .32s cubic-bezier(.2,1.4,.4,1)}
@keyframes pzrise{from{transform:translate(-50%,-42%) scale(.9);opacity:0}}
.pz-card h4{margin:0 0 6px;font-size:22px}
.pz-card p{margin:5px 0;font-size:14px;font-weight:700}
.pz-card .pz-how{font-size:12px;font-weight:600;opacity:.8;line-height:1.4}
.pz-card .pz-goals{justify-content:center;margin:8px 0}
.pz-card .pz-chip{background:#f1e4c8;box-shadow:none}
.pz-rew{font-size:16px!important;font-weight:800!important;color:#7a5a2a}
.pz-go,.pz-no{display:block;width:100%;border-radius:14px;font-weight:800}
.pz-go{margin-top:10px;height:48px;font-size:18px;color:#fff;background:linear-gradient(180deg,#7fcf62,#4fa33e);box-shadow:0 4px 0 #2f7a2a}
.pz-go:active{transform:translateY(3px);box-shadow:0 1px 0 #2f7a2a}
.pz-no{margin-top:9px;height:40px;font-size:15px;background:#f1e4c8}
.pz-foot{display:flex;justify-content:space-between;gap:8px;margin-top:8px;font-size:12px;font-weight:700;opacity:.85;text-align:left}
.pz-foot span:last-child{text-align:right}
`;
let cssDone=false,V=null,SPEED=1;
const EASE={io:k=>k<.5?2*k*k:1-2*(1-k)*(1-k),in:k=>k*k,out:k=>1-(1-k)*(1-k),back:k=>1+2.70158*Math.pow(k-1,3)+1.70158*Math.pow(k-1,2),
  nope:k=>Math.sin(Math.PI*k)*.42,die:k=>k<.3?-.16*Math.sin(Math.PI*k/.3):Math.pow((k-.3)/.7,2)};
const chip=(q,got)=>`<span class="pz-chip${got>=q.n?' done':''}"><i>${emoOf(q.k)}</i>${got===undefined?q.n:got>=q.n?'✓':got+'/'+q.n}</span>`;
const mkTile=(i,v)=>({v,x:colOf(i),y:rowOf(i),s:1,a:1,tw:null,land:-1e9});
function tween(v,t,o){t.tw=Object.assign({t0:v.t,d:200,x0:t.x,y0:t.y,x1:t.x,y1:t.y,s0:t.s,s1:t.s,a0:t.a,a1:t.a,e:'io'},o)}
function upd(v,t){const w=t.tw;if(!w)return;let k=(v.t-w.t0)/w.d;if(k<0)k=0;if(k>1)k=1;const e=EASE[w.e](k);
  t.x=w.x0+(w.x1-w.x0)*e;t.y=w.y0+(w.y1-w.y0)*e;t.s=w.s0+(w.s1-w.s0)*e;t.a=w.a0+(w.a1-w.a0)*e;if(k===1){t.tw=null;if(w.land)t.land=v.t}}

function open(ent){const p=P();payOwed(ent);
  if(!cssDone){const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);cssDone=true}
  const el=openMini(`<div class="pz"><div class="pz-top"><b>🧩 Puzzle hut</b><span class="pz-plays"></span><button class="pz-x" aria-label="Close">✕</button></div>
   <div class="pz-bar"><div class="pz-goals"></div><div class="pz-moves"><b>0</b><small>MOVES</small></div></div>
   <div class="pz-wrap"><canvas></canvas></div>
   <div class="pz-foot"><span class="pz-score"></span><span>🎟️ 1 play for every ${PER} orders delivered (up to ${BANK} kept)</span></div></div>`);
  const cv=el.querySelector('canvas'),v=V={el,ent,cv,g:cv.getContext('2d'),R:null,tiles:new Array(N).fill(null),dying:[],q:[],cur:null,busy:false,parts:[],fx:[],texts:[],
    sel:-1,drag:null,t:0,last:0,cs:40,idle:0,hint:null,card:null,shown:{gots:[],moves:0,score:0}};
  el.querySelector('.pz-x').onclick=close;
  cv.addEventListener('pointerdown',ev=>down(v,ev));cv.addEventListener('pointermove',ev=>move(v,ev));
  const up=()=>{v.drag=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  if(p.round)attach(v,p.round,false);else startCard(v);
  layout(v);bar(v);
  const loop=ts=>{if(V!==v||!cv.isConnected){if(V===v)V=null;return}const dt=Math.min(50,ts-(v.last||ts));v.last=ts;v.t+=dt*SPEED;step(v);draw(v);requestAnimationFrame(loop)};
  requestAnimationFrame(loop)}
function close(){const v=V;V=null;if(v)payOwed(v.ent);closeMini()}
addEventListener('resize',()=>{if(V&&V.cv.isConnected)layout(V)});
function layout(v){const root=v.el.querySelector('.pz'),wrap=v.el.querySelector('.pz-wrap'),chrome=root.offsetHeight-wrap.offsetHeight;
  const cs=Math.max(22,Math.min(56,Math.floor(Math.min((root.clientWidth-2*PAD)/W,(innerHeight*.92-24-chrome-2*PAD)/H))));
  const dpr=Math.min(3,window.devicePixelRatio||1),w=cs*W+2*PAD,h=cs*H+2*PAD;v.cs=cs;v.dpr=dpr;
  v.cv.style.width=w+'px';v.cv.style.height=h+'px';v.cv.width=Math.round(w*dpr);v.cv.height=Math.round(h*dpr)}
function attach(v,R,popIn){v.R=R;v.q=[];v.cur=null;v.busy=false;v.sel=-1;v.dying=[];v.hint=null;v.idle=v.t;
  for(let i=0;i<N;i++){const t=v.tiles[i]=mkTile(i,R.grid[i]);if(popIn){t.s=0;tween(v,t,{t0:v.t+(rowOf(i)+colOf(i))*22,d:260,s0:0,s1:1,e:'back'})}}
  v.shown={gots:R.goals.map(q=>q.got),moves:R.moves,score:R.score}}
function bar(v){const p=P(),R=v.R,n=plays(),el=v.el;
  el.querySelector('.pz-plays').textContent='🎟️ '+n+'/'+BANK;
  const gs=R?R.goals:nextSpec(p).goals,box=el.querySelector('.pz-bar .pz-goals');
  const h=gs.map((q,i)=>chip(q,R?v.shown.gots[i]:undefined)).join('');if(box._h!==h){box.innerHTML=h;box._h=h}
  const m=el.querySelector('.pz-moves');m.firstChild.textContent=R?v.shown.moves:nextSpec(p).moves;m.classList.toggle('low',!!R&&v.shown.moves<=3&&!R.over);
  el.querySelector('.pz-score').textContent='Score '+(R?v.shown.score:0)+' · Best '+(p.best|0)}
function hit(v,i){const c=v.el.querySelectorAll('.pz-bar .pz-chip')[i];if(c){c.classList.remove('hit');void c.offsetWidth;c.classList.add('hit')}}
function card(v,html){if(v.card)v.card.remove();if(!html){v.card=null;return}const d=document.createElement('div');d.className='pz-card';d.innerHTML=html;v.el.querySelector('.pz-wrap').appendChild(d);v.card=d;
  const go=d.querySelector('.pz-go'),no=d.querySelector('.pz-no');if(go)go.onclick=()=>start(v);if(no)no.onclick=close}
const earnLine=()=>{const k=toNext();return`<p>No plays left. Deliver ${k} more order${k>1?'s':''} to earn one.</p>`};
function startCard(v){const p=P(),s=nextSpec(p),n=plays(),r=reward();
  card(v,`<h4>Round ${p.wins+1}</h4><p>Collect</p><div class="pz-goals">${s.goals.map(q=>chip(q)).join('')}</div><p>in ${s.moves} moves</p><p class="pz-rew">Win: 🪙 ${r.c} · ⭐ ${r.x}</p>
   <p class="pz-how">Swap two neighbours to line up 3 or more. 4 leave a 🧺 basket that clears a row or column; 5 or more leave a 🐝 bee that gathers one kind.</p>
   ${n>0?'<button class="pz-go">Play</button>':earnLine()}<button class="pz-no">Close</button>`)}
function endCard(v,R){payOwed(v.ent);const n=plays(),again=n>0?'<button class="pz-go">Play again</button>':earnLine(),left=R.goals.filter(q=>q.got<q.n).map(q=>emoOf(q.k)+' '+(q.n-q.got)).join(', ');
  if(R.over==='win'){confetti(120);sFan();burst(v,W*H/2|0,40);
    card(v,`<h4>🎉 Harvest complete!</h4><p>${R.moves>0?R.moves+' move'+(R.moves>1?'s':'')+' to spare':'On the very last move'} · score ${R.score}</p><p class="pz-rew">+🪙 ${R.rew.c} · +⭐ ${R.rew.x}</p>${again}<button class="pz-no">Close</button>`)}
  else{tone(330,.2,'triangle',.12,.8);tone(247,.35,'triangle',.12,.7,.18);
    card(v,`<h4>Out of moves</h4><p>Still missing ${left}.</p><p>Score ${R.score}</p>${again}<button class="pz-no">Close</button>`)}
  bar(v)}
function start(v){const p=P();if(p.round||plays()<=0){bar(v);return}card(v,null);attach(v,newRound(p),true);bar(v);save();tone(520,.1,'triangle',.1,1.5)}

// ---------- input ----------
function cellAt(v,ev){const r=v.cv.getBoundingClientRect(),c=Math.floor((ev.clientX-r.left-PAD)/v.cs),w=Math.floor((ev.clientY-r.top-PAD)/v.cs);return c<0||w<0||c>=W||w>=H?-1:w*W+c}
const canPlay=v=>!v.busy&&v.R&&!v.R.over&&!v.card;
function down(v,ev){ev.preventDefault();v.idle=v.t;v.hint=null;if(!canPlay(v))return;const i=cellAt(v,ev);if(i<0){v.sel=-1;return}
  try{v.cv.setPointerCapture(ev.pointerId)}catch(_){}
  if(v.sel>=0&&adj(v.sel,i)){const a=v.sel;v.sel=-1;doMove(v,a,i);return}
  v.sel=v.sel===i?-1:i;v.drag={i,x:ev.clientX,y:ev.clientY,id:ev.pointerId};tone(660,.04,'sine',.05)}
function move(v,ev){const d=v.drag;if(!d||d.id!==ev.pointerId||!canPlay(v))return;const dx=ev.clientX-d.x,dy=ev.clientY-d.y;if(Math.max(Math.abs(dx),Math.abs(dy))<v.cs*.36)return;
  v.drag=null;const c=colOf(d.i),r=rowOf(d.i),j=Math.abs(dx)>Math.abs(dy)?(dx>0?(c<W-1?d.i+1:-1):(c>0?d.i-1:-1)):(dy>0?(r<H-1?d.i+W:-1):(r>0?d.i-W:-1));
  v.sel=-1;if(j>=0)doMove(v,d.i,j)}
function doMove(v,a,b){if(!canPlay(v))return false;const p=P(),R=p.round;if(R!==v.R)return false;v.hint=null;const steps=playMove(R,a,b);
  if(!steps){v.q.push({t:'nope',a,b})}else{if(R.over)settle(p,R);for(const s of steps)v.q.push(s);if(R.over)v.q.push({t:'wait',d:380},{t:'end'});save()}
  v.busy=true;if(!v.cur)next(v);return!!steps}

// ---------- animation ----------
function next(v){if(!v.q.length){v.busy=false;v.idle=v.t;return}const st=v.q.shift();v.cur={st,end:v.t+begin(v,st)}}
function step(v){while(v.cur&&v.t>=v.cur.end){const st=v.cur.st;v.cur=null;if(st.t==='fall')tone(150,.05,'sine',.06);next(v)}
  for(const t of v.tiles)if(t)upd(v,t);for(const t of v.dying)upd(v,t);v.dying=v.dying.filter(t=>t.tw);
  const dt=.016*SPEED;for(const q of v.parts){q.vy+=900*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.life-=dt}v.parts=v.parts.filter(q=>q.life>0);
  v.fx=v.fx.filter(f=>v.t<f.t0+f.d);v.texts=v.texts.filter(f=>v.t<f.t0+900);
  if(!v.busy&&v.R&&!v.R.over&&!v.card&&!v.hint&&v.t-v.idle>6000){const m=legalMoves(v.R.grid);if(m.length)v.hint=pick(m)}}
const px=(v,c)=>PAD+(c+.5)*v.cs;
function burst(v,i,n,col){const x=px(v,colOf(i)),y=px(v,rowOf(i));for(let k=0;k<n&&v.parts.length<260;k++){const a=rnd(0,7),sp=rnd(60,n>20?420:210);
  v.parts.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-120,life:rnd(.3,n>20?1.1:.6),r:rnd(1.6,3.6),c:col||pick(['#ffd166','#ff5a76','#79e6d4','#b57aff','#fff','#7fcf62'])})}}
function begin(v,st){const T=v.tiles;
  if(st.t==='wait')return st.d;
  if(st.t==='end'){endCard(v,v.R);return 0}
  if(st.t==='nope'){const a=T[st.a],b=T[st.b];if(a)tween(v,a,{d:280,x1:colOf(st.b),y1:rowOf(st.b),e:'nope'});if(b)tween(v,b,{d:280,x1:colOf(st.a),y1:rowOf(st.a),e:'nope'});sBad();return 290}
  if(st.t==='swap'){const a=T[st.a],b=T[st.b];T[st.a]=b;T[st.b]=a;if(a)tween(v,a,{d:150,x1:colOf(st.b),y1:rowOf(st.b)});if(b)tween(v,b,{d:150,x1:colOf(st.a),y1:rowOf(st.a)});
    v.shown.moves=st.moves;bar(v);tone(380,.08,'sine',.09,1.5);return 160}
  if(st.t==='clear'){const special=st.fx.length>0,dl=special?110:0;
    for(const f of st.fx){v.fx.push(Object.assign({t0:v.t,d:360},f));if(f.k==='line')tone(240,.28,'sawtooth',.05,3.2);else tone(180,.35,'square',.035,1.8)}
    st.cells.forEach((i,n)=>{const t=T[i];T[i]=null;if(!t)return;tween(v,t,{t0:v.t+dl,d:180,s1:0,a1:0,e:'die'});v.dying.push(t);const val=st.vals[n];burst(v,i,4,val<10?TILE[val][1]:SPEC[val][1])});
    for(const s of st.spawn){const t=T[s.i]=mkTile(s.i,s.v);t.s=0;tween(v,t,{t0:v.t+120,d:260,s0:0,s1:1,e:'back'});burst(v,s.i,8,'#fff');tone(880,.2,'triangle',.1,1.5,.08)}
    const old=v.shown.gots;v.shown.gots=st.gots;v.shown.score=st.score;bar(v);st.gots.forEach((n,i)=>{if(n!==old[i])hit(v,i)});
    const f=440*Math.pow(2,[0,2,4,7,9,12,14,16][Math.min(st.chain-1,7)]/12);tone(f,.14,'triangle',.13);tone(f*1.5,.16,'triangle',.08,1,.05);
    if(st.chain>=2&&st.cells.length){const i=st.cells[st.cells.length>>1];v.texts.push({s:'Chain ×'+st.chain,x:Math.max(50,Math.min(W*v.cs-40,px(v,colOf(i)))),y:px(v,rowOf(i)),t0:v.t})}
    return 190+dl}
  if(st.t==='fall'){let mx=0;const drop=(t,y1,dist)=>{const d=75*Math.sqrt(dist)+60;mx=Math.max(mx,d);tween(v,t,{d,y1,e:'in',land:1})};
    for(const[a,b]of st.mv){const t=T[a];T[b]=t;T[a]=null;if(t)drop(t,rowOf(b),rowOf(b)-rowOf(a))}
    for(const n of st.nw){const t=T[n.i]=mkTile(n.i,n.v);t.y=n.from;drop(t,rowOf(n.i),rowOf(n.i)-n.from)}
    return mx+50}
  if(st.t==='shuffle'){toast('No moves left: shuffling');tone(300,.12,'triangle',.1,1.6);tone(450,.12,'triangle',.1,1.6,.1);tone(600,.16,'triangle',.1,1.6,.2);
    if(st.perm){const old=T.slice();for(let j=0;j<N;j++){const t=T[j]=old[st.perm[j]];if(t)tween(v,t,{d:440,x1:colOf(j),y1:rowOf(j)})}}
    else for(let i=0;i<N;i++){const t=T[i]=mkTile(i,st.grid[i]);t.s=0;tween(v,t,{d:300,s0:0,s1:1,e:'back'})}
    return 480}
  return 0}

// ---------- drawing ----------
function drawTile(v,t,g,cs,wig){const cx=PAD+(t.x+.5)*cs,cy=PAD+(t.y+.5)*cs,sq=Math.max(0,1-(v.t-t.land)/200),sy=1-.13*Math.sin(Math.PI*sq)*sq;
  const w=(cs-4)*t.s,h=w*sy,x=-w/2,y=w/2-h-w*.03,r=w*.24,val=t.v,col=val<10?TILE[val]:SPEC[val];if(w<1||t.a<=.01)return;
  g.save();g.translate(cx,cy);if(wig)g.rotate(wig);g.globalAlpha=Math.max(0,Math.min(1,t.a));
  rr(g,x,y+h*.07,w,h,r,col[1]);rr(g,x,y,w,h*.95,r,col[0]);rr(g,x+w*.13,y+h*.07,w*.74,h*.17,h*.085,'rgba(255,255,255,.5)');
  if(val<10)em(g,emoOf(val),0,y+h*.5,w*.56);
  else{g.fillStyle='rgba(255,255,255,.85)';
    if(val===BASKET)for(let k=0;k<4;k++){g.save();g.translate(0,y+h*.47);g.rotate(k*Math.PI/2);g.beginPath();g.moveTo(w*.44,0);g.lineTo(w*.33,-w*.09);g.lineTo(w*.33,w*.09);g.fill();g.restore()}
    else for(let k=0;k<8;k++){const a=k*Math.PI/4+v.t/600;g.beginPath();g.arc(Math.cos(a)*w*.37,y+h*.47+Math.sin(a)*w*.37,w*.035,0,7);g.fill()}
    em(g,col[2],0,y+h*.48,w*.46)}
  g.restore()}
function draw(v){const g=v.g,cs=v.cs,cw=cs*W+2*PAD,ch=cs*H+2*PAD;g.setTransform(v.dpr,0,0,v.dpr,0,0);g.clearRect(0,0,cw,ch);g.lineJoin=g.lineCap='round';
  rr(g,0,0,cw,ch,16,'#6f4c2f');rr(g,2,2,cw-4,ch-4,14,'#84603c');
  for(let i=0;i<N;i++)rr(g,PAD+colOf(i)*cs+2,PAD+rowOf(i)*cs+2,cs-4,cs-4,cs*.22,(rowOf(i)+colOf(i))%2?'rgba(60,35,15,.22)':'rgba(60,35,15,.3)');
  const moving=[];
  for(let i=0;i<N;i++){const t=v.tiles[i];if(!t)continue;if(t.tw||i===v.sel){moving.push([t,i]);continue}
    const hn=v.hint&&(v.hint[0]===i||v.hint[1]===i)?Math.sin(v.t/90)*.1:0;drawTile(v,t,g,cs,hn)}
  for(const t of v.dying)drawTile(v,t,g,cs,0);
  for(const[t,i]of moving){if(i===v.sel&&!t.tw){const s=t.s;t.s=s*(1.07+.03*Math.sin(v.t/140));drawTile(v,t,g,cs,0);t.s=s;
      g.strokeStyle='#fff';g.lineWidth=3;rr(g,PAD+t.x*cs+1.5,PAD+t.y*cs+1.5,cs-3,cs-3,cs*.26);g.stroke()}else drawTile(v,t,g,cs,0)}
  for(const f of v.fx){const k=Math.min(1,(v.t-f.t0)/f.d),x=px(v,colOf(f.i)),y=px(v,rowOf(f.i));
    if(f.k==='line'){const th=cs*.7*(1-k)+2,len=Math.min(1,k*3);g.globalAlpha=1-k*k;
      if(f.dir==='h'){const x0=x-(x-PAD)*len,x1=x+(cw-PAD-x)*len;rr(g,x0,y-th/2,x1-x0,th,th/2,'#fff6c8')}else{const y0=y-(y-PAD)*len,y1=y+(ch-PAD-y)*len;rr(g,x-th/2,y0,th,y1-y0,th/2,'#fff6c8')}
      g.globalAlpha=1}
    else{const e=Math.min(1,k*2.2);g.globalAlpha=1-k;g.strokeStyle='#ffd84a';g.lineWidth=2;for(const c of f.cells){const tx=px(v,colOf(c)),ty=px(v,rowOf(c));g.beginPath();g.moveTo(x,y);g.lineTo(x+(tx-x)*e,y+(ty-y)*e);g.stroke();
        g.beginPath();g.arc(x+(tx-x)*e,y+(ty-y)*e,cs*.1,0,7);g.fillStyle='#ffb800';g.fill()}g.globalAlpha=1}}
  for(const q of v.parts){g.globalAlpha=Math.min(1,q.life*3);g.beginPath();g.arc(q.x,q.y,q.r,0,7);g.fillStyle=q.c;g.fill()}g.globalAlpha=1;
  g.font='900 '+Math.round(cs*.46)+'px ui-rounded,system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
  for(const f of v.texts){const k=(v.t-f.t0)/900,y=f.y-k*cs*.9;g.globalAlpha=Math.min(1,(1-k)*2.5);g.lineWidth=5;g.strokeStyle='rgba(74,52,36,.9)';g.strokeText(f.s,f.x,y);g.fillStyle='#ffe07a';g.fillText(f.s,f.x,y)}
  g.globalAlpha=1}

// ---------- the hut on the map ----------
ART.puzzle=()=>mk(2,2,30,(g,W,H)=>{
  rr(g,2,H-11,W-4,12,6,'rgba(20,40,20,.25)');
  rr(g,9,H-44,W-18,40,4,'#fdf0d6');g.fillStyle='rgba(0,0,0,.12)';g.fillRect(9,H-10,W-18,6);
  // door and round window
  rr(g,W*.5-12,H-36,24,32,[12,12,0,0],'#fff');rr(g,W*.5-10,H-34,20,30,[10,10,0,0],'#e2607a');g.fillStyle='#ffe07a';g.beginPath();g.arc(W*.5+5,H-18,1.9,0,7);g.fill();
  for(const x of[22,W-22]){g.beginPath();g.arc(x,H-26,8.5,0,7);g.fillStyle='#fff';g.fill();g.beginPath();g.arc(x,H-26,6.5,0,7);g.fillStyle='#9fd6f5';g.fill();g.fillStyle='#fff';g.fillRect(x-1,H-32,2,12);g.fillRect(x-6,H-27,12,2)}
  // patchwork dome roof
  const cols=['#f6c945','#7fcf62','#ff8fa8','#79bfee','#b79af0','#ffa861'];
  g.save();g.beginPath();g.moveTo(0,H-40);g.bezierCurveTo(2,-34,W-2,-34,W,H-40);g.closePath();g.clip();
  g.fillStyle='#7a5ad0';g.fillRect(0,-30,W,H);
  for(let j=0;j<5;j++)for(let i=0;i<7;i++){const x=i*16-8+(j%2)*8,y=-18+j*15;rr(g,x+1,y+1,14,13,4,cols[(i*2+j*3)%6]);rr(g,x+3,y+2.5,10,3,1.5,'rgba(255,255,255,.4)')}
  g.fillStyle='rgba(0,0,0,.18)';g.fillRect(0,H-45,W,5);g.restore();
  rr(g,-2,H-43,W+4,7,3.5,'#5c41b0');
  // pennant
  g.fillStyle='#4a3424';g.fillRect(W/2-1,-27,2,16);g.beginPath();g.moveTo(W/2+1,-27);g.lineTo(W/2+15,-22);g.lineTo(W/2+1,-17);g.fillStyle='#ff5a76';g.fill();
  // sign over the door
  g.beginPath();g.arc(W/2,H-52,12,0,7);g.fillStyle='rgba(0,0,0,.2)';g.fill();g.beginPath();g.arc(W/2,H-54,12,0,7);g.fillStyle='#fffaf0';g.fill();em(g,'🧩',W/2,H-54,15)});
delete SPRC.puzzle;delete THUMB.puzzle;

MINI.puzzle={open,
  bubble(){const p=P();return p.round||plays()>0?'🧩':null},
  // hooks for the automated tests (not used by the game itself)
  _test:{
    info:()=>{const p=P(),R=p.round;return{plays:plays(),used:p.used,wins:p.wins,lost:p.lost,best:p.best,owed:p.owed,open:!!(V&&V.cv.isConnected),busy:!!(V&&V.busy),card:V&&V.card?V.card.querySelector('h4,p').textContent:null,
      cell:V?V.cs:0,round:R&&{moves:R.moves,score:R.score,goals:R.goals.map(q=>emoOf(q.k)+q.got+'/'+q.n).join(' '),grid:R.grid.join(',')}}},
    round:()=>P().round,view:()=>V,moves:()=>P().round?legalMoves(P().round.grid):[],best:()=>P().round?bestMove(P().round):null,
    start:()=>V&&start(V),play:(a,b)=>V?doMove(V,a,b):false,close,
    set speed(x){SPEED=x},
    shuffle:()=>{const R=P().round;if(!V||V.busy||!R)return false;V.q.push(reshuffle(R));V.busy=true;next(V);save();return true},
    // plays the best move through the panel, with animation; returns the move or null when busy or over
    auto:()=>{const R=P().round;if(!V||V.busy||!R)return null;const m=bestMove(R);return m&&doMove(V,m[0],m[1])?m:null},
    // checks the rules on a fresh board without drawing: no ready-made match, a legal move, and bookkeeping after each move
    check:(rounds)=>{const bad=[];for(let n=0;n<(rounds||50);n++){const s=makeSpec(n%14),R={grid:freshGrid(s.kinds),kinds:s.kinds,goals:s.goals.map(q=>({k:q.k,n:q.n,got:0})),moves:s.moves,score:0,over:null};
        if(groups(R.grid).length)bad.push('start has a match');if(!legalMoves(R.grid).length)bad.push('start has no move');
        while(!R.over){const ms=legalMoves(R.grid);if(!ms.length){bad.push('stuck');break}const m=n%2?pick(ms):bestMove(R),st=playMove(R,m[0],m[1]);if(!st){bad.push('legal move refused');break}
          if(groups(R.grid).length)bad.push('match left on board');if(R.grid.some(x=>!(x>=0&&(x<6||x===BASKET||x===BEE))))bad.push('hole or bad tile');if(R.grid.some(x=>x<6&&!R.kinds.includes(x)))bad.push('wrong kind')}}
      return bad.length?bad.slice(0,8).join('; '):'ok'},
    // win rate of the simple player at a given number of rounds won, for tuning
    sim:(w,n,o)=>{let win=0,left=0,sh=0;for(let k=0;k<n;k++){const s=makeSpec(w,o),R={grid:freshGrid(s.kinds),kinds:s.kinds,goals:s.goals.map(q=>({k:q.k,n:q.n,got:0})),moves:s.moves,score:0,over:null};
        while(!R.over){const m=bestMove(R);for(const st of playMove(R,m[0],m[1]))if(st.t==='shuffle')sh++}if(R.over==='win'){win++;left+=R.moves}}
      return{w,win:win/n,spare:win?left/win:0,shuffles:sh}}
  }};
})();
