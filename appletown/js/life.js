'use strict';
// Map life: townsfolk who walk between places, a few butterflies and the odd bird. Nothing here is saved; it is rebuilt on load.
(function(){
const N=MAP*MAP,BUDGET=1400,PMAX=96,GRASS=3; // a grass step costs 3 path steps, so walkers take paths when they can
const walk=new Uint8Array(N);                 // 0 blocked, 1 path, 2 grass
const dist=new Int16Array(N),prev=new Int16Array(N),seen=new Int16Array(N);let seenN=0,pending=0;
const BK=[0,1,2,3].map(()=>new Int16Array(N)),bl=[0,0,0,0];
const dests=new Int32Array(512);let destN=0;  // tile*4 + thought (0 none, 1 a good, 2 a heart)
const spots=new Float32Array(96);let spotN=0; // x,y pairs where butterflies gather
const walkers=[];let want=2,lastS=null,lastSig=0,sinceBuild=0,routed=false;
const SHIRT=['#e4574f','#f2a93b','#4f8fd0','#5cab4a','#b57aff','#ff8fb0','#3f9a8a','#fff3e0','#d9654f','#6aa7d8'];
const HAIR=['#4a3424','#2b2320','#8a5a35','#d9a441','#b0553f','#e8e2d6','#6b4a2b'];
const SKIN=['#f6d2b0','#e9b98f','#c98f62','#9a6642','#fbe0c6'];
const LEGS=['#4a4f6a','#5a4a3a','#3d4652','#6b5a7a'];
const WING=['#ffd24d','#ff9fc4','#fff8ea','#9fd6f5','#ffb36b'];

// A building is tall when its picture rises well above its own tiles (houses, trees, lamps).
function tall(t){const d=B[t];if(!d)return true;if(d.flat)return false;const s=spr(t);return s.h-d.h*TS-2*s.ox>=20}
function addDest(tx,ty,code){if(tx<0||ty<0||tx>=MAP||ty>=MAP||destN>=dests.length)return;const i=ty*MAP+tx;if(walk[i])dests[destN++]=i*4+code}
function addSpot(x,y){if(spotN<spots.length/2){spots[spotN*2]=x;spots[spotN*2+1]=y;spotN++}}
function rebuild(){
  for(let cy=0;cy<MAP/CH;cy++)for(let cx=0;cx<MAP/CH;cx++){const ok=!!S.land[cx+','+cy];
    for(let j=0;j<CH;j++){let i=(cy*CH+j)*MAP+cx*CH;for(let k=0;k<CH;k++,i++){const o=occ[i];let w=0;if(ok){if(!o)w=2;else{const e=E.get(o);if(e&&e.type==='path')w=1}}walk[i]=w}}}
  // depth: we are drawn after every building, so nobody may stand just behind (north of) a tall one
  for(let n=0;n<S.ents.length;n++){const e=S.ents[n],d=B[e.type];if(!d||e.y<1||!tall(e.type))continue;for(let i=0;i<d.w;i++)walk[(e.y-1)*MAP+e.x+i]=0}
  destN=0;spotN=0;let p=0;
  for(let n=0;n<S.ents.length;n++){const e=S.ents[n],d=B[e.type];if(!d)continue;const k=d.kind,t=e.type;if(k==='house')p+=d.pop;
    if(k==='field'||t==='flowers')addSpot((e.x+d.w/2)*TS,(e.y+d.h/2)*TS);
    else if(t==='park'){addSpot(e.x*TS+22,(e.y+d.h)*TS-22);addSpot((e.x+d.w)*TS-22,(e.y+d.h)*TS-22)}
    const soft=t==='park'||t==='fountain'||t==='pond'||t==='bench';
    if(!(soft||k==='house'||k==='market'||k==='shop'||k==='civic'||k==='hall'||k==='barn'||k==='mini'))continue;
    const code=soft?2:k==='market'||k==='shop'?1:0;
    for(let i=0;i<d.w;i++)addDest(e.x+i,e.y+d.h,code);                 // the front
    if(soft){for(let j=0;j<d.h;j++){addDest(e.x-1,e.y+j,code);addDest(e.x+d.w,e.y+j,code)}for(let i=0;i<d.w;i++)addDest(e.x+i,e.y-1,code)}}
  want=Math.max(2,Math.min(14,Math.round(p/5)))}
function sig(){let h=S.ents.length*7+0;for(const k in S.land)h+=131;for(let n=0;n<S.ents.length;n++){const e=S.ents[n];h=(h*31+e.id*7+e.x*MAP+e.y)|0}return h}

// ---------- routes: breadth-first over the tile grid with step costs 1 (path) and 3 (grass), four buckets ----------
function relax(m,c,d){const w=walk[m];if(!w)return;const nd=d+(w===1?1:GRASS);if(nd<dist[m]){dist[m]=nd;prev[m]=c;const b=nd&3;if(bl[b]<N){BK[b][bl[b]++]=m;pending++}}}
function route(s,goal){dist.fill(32767);seenN=0;bl[0]=bl[1]=bl[2]=bl[3]=0;dist[s]=0;BK[0][0]=s;bl[0]=1;pending=1;
  for(let d=0;pending>0;d++){const b=d&3,q=BK[b],n=bl[b];
    for(let i=0;i<n;i++){const c=q[i];if(dist[c]!==d)continue;if(c===goal)return true;if(seenN>=BUDGET)return false;seen[seenN++]=c;const x=c%MAP;
      if(x>0)relax(c-1,c,d);if(x<MAP-1)relax(c+1,c,d);if(c>=MAP)relax(c-MAP,c,d);if(c<N-MAP)relax(c+MAP,c,d)}
    pending-=n;bl[b]=0}
  return false}
function setPath(w,s,goal){let L=0;for(let c=goal;c!==s;c=prev[c])L++;let c=goal;for(let k=L;k>PMAX;k--)c=prev[c];
  const n=Math.min(L,PMAX);for(let k=n-1;k>=0;k--){w.path[k]=c;c=prev[c]}w.pn=n;w.pi=0;return L<=PMAX}
function plan(w){const s=w.ty*MAP+w.tx;let goal=-1,code=0;
  if(destN&&Math.random()<.85){const v=dests[Math.random()*destN|0];goal=v>>2;code=v&3}
  if(goal>=0&&goal!==s&&route(s,goal)){w.code=setPath(w,s,goal)?code:0;return}
  if(goal<0||goal===s)route(s,-1);
  // no place to go, or it cannot be reached: stroll to somewhere near
  const m=Math.min(seenN,120);if(m>1){setPath(w,s,seen[1+Math.random()*(m-1)|0]);w.code=0}else w.wait=rnd(2,4)}
function nearest(tx,ty){tx=Math.max(0,Math.min(MAP-1,tx));ty=Math.max(0,Math.min(MAP-1,ty));if(walk[ty*MAP+tx])return ty*MAP+tx;
  for(let r=1;r<MAP;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;const x=tx+i,y=ty+j;if(x>=0&&y>=0&&x<MAP&&y<MAP&&walk[y*MAP+x])return y*MAP+x}
  return-1}

// ---------- townsfolk ----------
function pos(w){w.x=(w.tx+(w.nx-w.tx)*w.p+.5)*TS+w.ox;w.y=(w.ty+(w.ny-w.ty)*w.p+.5)*TS+w.oy}
function put(w,i){w.tx=w.nx=i%MAP;w.ty=w.ny=i/MAP|0;w.p=0;w.moving=false;w.pi=w.pn=0;w.bubT=0;pos(w)}
function spawn(){let i=-1;if(destN)i=dests[Math.random()*destN|0]>>2;if(i<0)i=nearest(24,22);if(i<0)return false;
  const w={tx:0,ty:0,nx:0,ny:0,p:0,x:0,y:0,ox:rnd(-9,9),oy:rnd(2,12),moving:false,path:new Int16Array(PMAX),pi:0,pn:0,wait:rnd(0,3),speed:rnd(22,31),phase:rnd(0,6),dir:0,code:0,
    shirt:pick(SHIRT),hair:pick(HAIR),skin:pick(SKIN),legs:pick(LEGS),hat:Math.random()<.22?1+(Math.random()*2|0):0,hatC:pick(SHIRT),alpha:0,dying:false,bub:'',bubT:0,bubMax:1};
  put(w,i);walkers.push(w);return true}
function goodEmoji(){const a=availGoods();return a.length?GOODS[pick(a)].e:'🍎'}
function arrive(w){w.wait=rnd(2,6);w.dir=0;if(w.code&&Math.random()<.45){w.bub=w.code===2?'❤️':goodEmoji();w.bubMax=w.bubT=Math.min(w.wait,3.2)}w.code=0}
function step(w,dt){
  if(w.dying)w.alpha-=dt*2;else if(w.alpha<1)w.alpha=Math.min(1,w.alpha+dt*2);
  if(w.bubT>0)w.bubT-=dt;
  if(w.moving){w.p+=w.speed*dt/TS;w.phase+=dt*w.speed*.42;if(w.p>=1){w.tx=w.nx;w.ty=w.ny;w.p=0;w.moving=false;if(w.pi>=w.pn)arrive(w)}}
  if(!w.moving){
    if(w.pi<w.pn){const n=w.path[w.pi],nx=n%MAP,ny=n/MAP|0;
      if(walk[n]&&Math.abs(nx-w.tx)+Math.abs(ny-w.ty)===1){w.pi++;w.nx=nx;w.ny=ny;w.moving=true;w.dir=ny>w.ty?0:nx<w.tx?1:nx>w.tx?2:3}
      else{w.pi=w.pn=0;w.wait=rnd(.3,1)}}
    else if(w.wait>0)w.wait-=dt;
    else if(!routed&&!w.dying){routed=true;plan(w)}}
  pos(w)}
// after the map changes: nobody may be left standing in a building or walking into one
function settle(){for(let n=walkers.length-1;n>=0;n--){const w=walkers[n],tx=Math.floor(w.x/TS),ty=Math.floor(w.y/TS);
    if(tx<0||ty<0||tx>=MAP||ty>=MAP||!walk[ty*MAP+tx]){const f=nearest(tx,ty);if(f<0)walkers.splice(n,1);else{put(w,f);w.alpha=0;w.wait=rnd(.5,2)}}
    else if(w.moving&&!walk[w.ny*MAP+w.nx]){const ax=w.tx,ay=w.ty;w.tx=w.nx;w.ty=w.ny;w.nx=ax;w.ny=ay;w.p=1-w.p;w.pi=w.pn=0;w.dir=[3,2,1,0][w.dir]}}
  let alive=0;for(let n=0;n<walkers.length;n++)if(!walkers[n].dying)alive++;
  while(alive<want&&spawn())alive++;
  for(let n=walkers.length-1;n>=0&&alive>want;n--)if(!walkers[n].dying){walkers[n].dying=true;alive--}}
function sync(dt){if(!S)return false;sinceBuild+=dt;
  if(S!==lastS){lastS=S;walkers.length=0;lastSig=sig();sinceBuild=0;for(let n=0;n<flies.length;n++)flies[n].life=0;rebuild();settle();return true}
  const h=sig();if(h!==lastSig||sinceBuild>2){lastSig=h;sinceBuild=0;rebuild();settle()}return true}

function drawWalker(g,w){const X=w.x,Y=w.y,st=w.moving?Math.sin(w.phase):0,bob=w.moving?Math.abs(st)*.9:0,up=w.dir===3,f=w.dir===1?-1:w.dir===2?1:0;
  g.globalAlpha=Math.max(0,w.alpha);
  g.fillStyle='rgba(20,40,20,.24)';g.beginPath();g.ellipse(X,Y+.5,5.6,2.3,0,0,7);g.fill();
  g.fillStyle=w.legs;const l1=st>0?st*1.8:0,l2=st<0?-st*1.8:0;g.fillRect(X-3.1,Y-4.2,2.4,4.2-l1);g.fillRect(X+.7,Y-4.2,2.4,4.2-l2);
  rr(g,X-4.6,Y-11-bob,9.2,7.6,3,w.shirt);
  g.fillStyle=w.skin;g.beginPath();g.arc(X,Y-14.6-bob,4.8,0,7);g.fill();
  g.fillStyle=w.hair;g.beginPath();if(up)g.arc(X,Y-14.9-bob,5,0,7);else g.arc(X,Y-15.3-bob,5,Math.PI*1.04,-Math.PI*.04);g.fill();
  if(!up){g.fillStyle='#3a2a20';g.fillRect(X-2.3+f*1.3,Y-14.3-bob,1.2,1.6);g.fillRect(X+1.1+f*1.3,Y-14.3-bob,1.2,1.6)}
  if(w.hat===1){g.fillStyle='#e3bd62';g.beginPath();g.ellipse(X,Y-18-bob,6.8,2,0,0,7);g.fill();rr(g,X-3.5,Y-21.8-bob,7,4.2,2,'#f0d283')}
  else if(w.hat===2){g.fillStyle=w.hatC;g.beginPath();g.arc(X,Y-17-bob,5.1,Math.PI,0);g.fill();if(!up)g.fillRect(f<0?X-8.2:f>0?X+2:X-3.4,Y-17.7-bob,f?6.2:6.8,1.6)}
  g.globalAlpha=1}
function drawThought(g,w){const k=Math.min(1,w.bubT*3,(w.bubMax-w.bubT)*4),X=w.x+9,Y=w.y-31;if(k<=0)return;g.globalAlpha=k*Math.max(0,w.alpha);
  g.fillStyle='rgba(0,0,0,.16)';g.beginPath();g.arc(X,Y+1.5,8.2,0,7);g.fill();
  g.fillStyle='#fff';g.beginPath();g.arc(X,Y,8,0,7);g.arc(X-5.5,Y+9,2,0,7);g.arc(X-7.5,Y+12.5,1.2,0,7);g.fill();
  em(g,w.bub,X,Y,9.5);g.globalAlpha=1}

// ---------- butterflies ----------
const flies=[];for(let i=0;i<5;i++)flies.push({ax:0,ay:0,ph:i*1.7+rnd(0,1),col:WING[i%WING.length],life:0,max:1,on:false});
function updFlies(dt){const n=Math.min(flies.length,spotN);for(let i=0;i<flies.length;i++){const b=flies[i];b.life-=dt;if(b.life>0)continue;
    if(i<n){const k=Math.random()*spotN|0;b.ax=spots[k*2];b.ay=spots[k*2+1];b.max=b.life=rnd(12,24);b.on=true}else{b.on=false;b.life=3}}}
function drawFlies(g,t,x0,y0,x1,y1){for(let i=0;i<flies.length;i++){const b=flies[i];if(!b.on)continue;
    const x=b.ax+Math.sin(t*.7+b.ph)*26+Math.sin(t*1.9+b.ph*2)*8,y=b.ay-10+Math.cos(t*.9+b.ph*1.3)*16+Math.sin(t*2.3+b.ph)*5;
    if(x<x0||x>x1||y<y0||y>y1)continue;const fl=.25+.75*Math.abs(Math.sin(t*13+b.ph));
    g.globalAlpha=Math.max(0,Math.min(1,b.life,b.max-b.life));g.fillStyle=b.col;g.beginPath();g.ellipse(x-2.6*fl,y,2.6*fl,3.2,0,0,7);g.ellipse(x+2.6*fl,y,2.6*fl,3.2,0,0,7);g.fill();
    g.fillStyle='#4a3424';g.fillRect(x-.6,y-2.4,1.2,4.8)}
  g.globalAlpha=1}

// ---------- birds: now and then one or two cross the sky, with a shadow on the ground ----------
const birds=[{on:false,x:0,y:0,end:0,dir:1,v:0,ph:0},{on:false,x:0,y:0,end:0,dir:1,v:0,ph:0}];let birdT=rnd(6,14);
function updBirds(dt){let any=false;for(let i=0;i<birds.length;i++){const b=birds[i];if(!b.on)continue;b.x+=b.dir*b.v*dt;b.ph+=dt;if((b.x-b.end)*b.dir>0)b.on=false;else any=true}
  if(any)return;birdT-=dt;if(birdT>0)return;birdT=rnd(16,36);
  const hw=cw/2/cam.z,hh=ch/2/cam.z,dir=Math.random()<.5?1:-1,y=cam.y+rnd(-.6,.4)*hh,v=rnd(70,100),two=Math.random()<.4;
  for(let i=0;i<(two?2:1);i++){const b=birds[i];b.on=true;b.dir=dir;b.v=v;b.x=cam.x-dir*(hw+50+i*30);b.end=cam.x+dir*(hw+90);b.y=y+i*16;b.ph=i*.4}}
function drawBirds(g,x0,y0,x1,y1){for(let i=0;i<birds.length;i++){const b=birds[i];if(!b.on||b.x<x0-20||b.x>x1+20)continue;
    const x=b.x,y=b.y+Math.sin(b.ph*1.3)*5,f=Math.sin(b.ph*9),d=b.dir;
    g.fillStyle='rgba(20,40,20,.16)';g.beginPath();g.ellipse(x+12,y+48,7-f,2.6,0,0,7);g.fill();
    g.strokeStyle='#fdf8ec';g.lineWidth=2.6;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x-d*2,y-6*f-2,x-d*5,y-8*f);g.moveTo(x,y);g.quadraticCurveTo(x-d*1,y+3*f+3,x-d*4,y+5*f+5);g.stroke();
    g.fillStyle='#fdf8ec';g.beginPath();g.ellipse(x,y,5,2.6,d*.15,0,7);g.fill();
    g.fillStyle='#f2a93b';g.beginPath();g.moveTo(x+d*4.6,y-1);g.lineTo(x+d*7.6,y+.3);g.lineTo(x+d*4.6,y+1.4);g.fill();
    g.fillStyle='#3a2a20';g.fillRect(x+d*2.6-.6,y-1.3,1.2,1.2)}}

LIFE.push({
  update(dt){if(!sync(dt))return;routed=false;
    for(let n=walkers.length-1;n>=0;n--){const w=walkers[n];step(w,dt);if(w.dying&&w.alpha<=0)walkers.splice(n,1)}
    updFlies(dt);updBirds(dt)},
  draw(g,t){if(!S)return;if(S!==lastS)sync(0); // a town shown behind the start screen, before the first update
    const hw=cw/2/cam.z,hh=ch/2/cam.z,x0=cam.x-hw-12,x1=cam.x+hw+12,y0=cam.y-hh-6,y1=cam.y+hh+26;
    for(let i=1;i<walkers.length;i++){const w=walkers[i];let j=i-1;while(j>=0&&walkers[j].y>w.y){walkers[j+1]=walkers[j];j--}walkers[j+1]=w} // nearer ones on top
    for(let n=0;n<walkers.length;n++){const w=walkers[n];if(w.x>x0&&w.x<x1&&w.y>y0&&w.y<y1)drawWalker(g,w)}
    for(let n=0;n<walkers.length;n++){const w=walkers[n];if(w.bubT>0&&w.x>x0&&w.x<x1&&w.y>y0&&w.y<y1+30)drawThought(g,w)}
    drawFlies(g,t,x0,y0,x1,y1);drawBirds(g,x0,y0,x1,y1)}
});
// For tests only: LIFE.poke() sends a bird across now and gives everyone a thought.
LIFE.poke=()=>{birdT=0;for(const w of walkers){w.bub=Math.random()<.5?'❤️':goodEmoji();w.bubMax=w.bubT=3}};
// For tests: where everyone is, and how many stand where they must not (checked against the live map, not our own grid).
LIFE.debug=()=>{let bad=0,behind=0;const ws=walkers.map(w=>{const tx=Math.floor(w.x/TS),ty=Math.floor(w.y/TS),o=tx>=0&&ty>=0&&tx<MAP&&ty<MAP?occ[ty*MAP+tx]:-1,e=o>0?E.get(o):null;
    const b=!landOK(tx,ty)||(o!==0&&!(e&&e.type==='path')),s=ty+1<MAP&&tx>=0&&tx<MAP?E.get(occ[(ty+1)*MAP+tx]):null,bh=!!(s&&tall(s.type));if(b)bad++;if(bh)behind++;
    return{x:Math.round(w.x),y:Math.round(w.y),tx,ty,moving:w.moving,onPath:!!(e&&e.type==='path'),bad:b,behind:bh,thought:w.bubT>0?w.bub:''}});
  return{want,count:walkers.length,bad,behind,walkers:ws,butterflies:flies.filter(b=>b.on).length,birds:birds.filter(b=>b.on).map(b=>({x:Math.round(b.x),y:Math.round(b.y)})),dests:destN,spots:spotN}};
})();
