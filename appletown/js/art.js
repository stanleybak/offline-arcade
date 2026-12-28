'use strict';
// All pictures are drawn here in code. Goods and animals use the device's emoji.
const TS=48,SC=2,EF='"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif',INK='rgba(74,52,36,.6)';
const ECACHE={};
function emo(e){let c=ECACHE[e];if(c)return c;c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d');g.font='64px '+EF;g.textAlign='center';g.textBaseline='middle';g.fillText(e,48,52);return ECACHE[e]=c}
function em(g,e,x,y,s){const k=s*.75;g.drawImage(emo(e),x-k,y-k,k*2,k*2)}
function mk(w,h,lift,fn){const P=14,c=document.createElement('canvas');c.width=(w*TS+2*P)*SC;c.height=(h*TS+lift+2*P)*SC;const g=c.getContext('2d');g.scale(SC,SC);g.translate(P,P+lift);g.lineJoin=g.lineCap='round';fn(g,w*TS,h*TS);return{c,ox:P,oy:P+lift,w:c.width/SC,h:c.height/SC}}
function rr(g,x,y,w,h,r,f){g.beginPath();g.roundRect(x,y,w,h,r);if(f){g.fillStyle=f;g.fill()}}
function shade(col,a){const n=parseInt(col.slice(1),16),f=a<0?0:255,k=Math.abs(a),m=v=>Math.round(v+(f-v)*k);return'rgb('+m(n>>16)+','+m(n>>8&255)+','+m(n&255)+')'}
function ink(g,w){g.strokeStyle=INK;g.lineWidth=w||1.2;g.stroke()}
function vgrad(g,y0,y1,a,b){const q=g.createLinearGradient(0,y0,0,y1);q.addColorStop(0,a);q.addColorStop(1,b);return q}
function groundShadow(g,x,y,w,h){g.fillStyle='rgba(20,45,20,.2)';g.beginPath();g.moveTo(x,y+h);g.lineTo(x+w,y+h);g.lineTo(x+w+13,y+h-9);g.lineTo(x+w+13,y+12);g.lineTo(x+w,y+2);g.closePath();g.fill();rr(g,x-3,y+h-6,w+6,10,5,'rgba(20,45,20,.22)')}
function shingles(g,x,y,w,h,col){g.strokeStyle=col||'rgba(0,0,0,.13)';g.lineWidth=1;let k=0;for(let yy=y+6;yy<y+h+3;yy+=7,k++){g.beginPath();for(let xx=x-9+(k%2)*4.5;xx<x+w+9;xx+=9){g.moveTo(xx+4.5,yy);g.arc(xx,yy,4.5,0,Math.PI)}g.stroke()}}
function windowArt(g,cx,y,s,o){const x=cx-s/2;
  if(o.shut){g.fillStyle=o.shut;g.fillRect(x-6,y-1,5,s+2);g.fillRect(x+s+1,y-1,5,s+2);g.strokeStyle='rgba(0,0,0,.18)';g.lineWidth=.8;for(let i=2;i<s;i+=3){g.beginPath();g.moveTo(x-6,y+i);g.lineTo(x-1,y+i);g.moveTo(x+s+1,y+i);g.lineTo(x+s+6,y+i);g.stroke()}}
  rr(g,x-2,y-2,s+4,s+4,2.5,'#fffdf6');ink(g,1);rr(g,x,y,s,s,1.5,vgrad(g,y,y+s,'#c9ecff','#86c3ea'));
  g.fillStyle='rgba(255,255,255,.55)';g.beginPath();g.moveTo(x+1,y+s*.55);g.lineTo(x+s*.55,y+1);g.lineTo(x+s*.8,y+1);g.lineTo(x+1,y+s*.8);g.fill();
  g.fillStyle='#fffdf6';g.fillRect(x+s/2-.8,y,1.6,s);g.fillRect(x,y+s/2-.8,s,1.6);
  if(o.box){rr(g,x-3,y+s+1,s+6,5,2,'#9a6a3c');const cs=['#ff6f91','#ffd24d','#ff8a5c','#fff'];for(let i=0;i<4;i++){g.beginPath();g.arc(x-1+i*(s+2)/3,y+s+1,2.3,0,7);g.fillStyle=cs[(i+(cx|0))%4];g.fill()}g.fillStyle='#4fa63f';for(let i=0;i<3;i++){g.beginPath();g.arc(x+2+i*(s-2)/2,y+s+2.5,1.6,0,7);g.fill()}}}
function doorArt(g,cx,by,w,h,col){rr(g,cx-w/2-2.5,by-h-2.5,w+5,h+2.5,[w/2+2,w/2+2,0,0],'#fffdf6');ink(g,1);rr(g,cx-w/2,by-h,w,h,[w/2,w/2,0,0],vgrad(g,by-h,by,shade(col,.12),shade(col,-.12)));
  g.strokeStyle='rgba(0,0,0,.2)';g.lineWidth=1;g.strokeRect(cx-w/2+2.5,by-h*.5,w-5,h*.42);g.beginPath();g.arc(cx,by-h+w/2,w/2-2.5,Math.PI,0);g.fillStyle='#bfe6fb';g.fill();
  g.beginPath();g.arc(cx+w/2-3.5,by-h*.4,1.6,0,7);g.fillStyle='#f6d06a';g.fill();rr(g,cx-w/2-4,by-1,w+8,4,1.5,'#d8cdb8')}
function awning(g,x,y,w,col){const n=Math.round(w/9),sw=w/n;for(let i=0;i<n;i++){g.fillStyle=i%2?'#fffdf6':col;g.beginPath();g.moveTo(x+i*sw+2,y);g.lineTo(x+(i+1)*sw+2,y);g.lineTo(x+(i+1)*sw,y+10);g.lineTo(x+i*sw,y+10);g.closePath();g.fill();g.beginPath();g.arc(x+i*sw+sw/2,y+10,sw/2,0,Math.PI);g.fill()}
  g.fillStyle='rgba(0,0,0,.14)';g.fillRect(x,y+13,w,3);g.strokeStyle=INK;g.lineWidth=1;g.beginPath();g.moveTo(x+2,y);g.lineTo(x+w+2,y);g.stroke()}
function badge(g,cx,cy,r,e){g.beginPath();g.arc(cx,cy+2.5,r+2,0,7);g.fillStyle='rgba(0,0,0,.22)';g.fill();g.beginPath();g.arc(cx,cy,r+2,0,7);g.fillStyle='#8a5f36';g.fill();g.beginPath();g.arc(cx,cy,r,0,7);g.fillStyle='#fffaf0';g.fill();em(g,e,cx,cy+.5,r*1.2)}
// A building seen from the front and a little above: a front wall with a two-slope roof over the rest of its plot.
function house(g,W,H,o){
  const wh=o.wh||TS*.8,m=5,by=H-3,wy=by-wh,ry0=-(o.lift||14),ey=wy+6,rm=ry0+(ey-ry0)*.4,roof=o.roof,wall=o.wall;
  groundShadow(g,m,ry0+6,W-2*m,by-ry0-6);
  // wall
  rr(g,m,wy,W-2*m,wh,2,vgrad(g,wy,by,shade(wall,-.1),shade(wall,.04)));
  g.save();g.beginPath();g.rect(m,wy,W-2*m,wh);g.clip();g.strokeStyle='rgba(60,40,20,.09)';g.lineWidth=1;
  if(o.tex==='plank')for(let x=m+7;x<W-m;x+=7){g.beginPath();g.moveTo(x,wy);g.lineTo(x,by);g.stroke()}
  else if(o.tex==='brick')for(let y=wy+5,k=0;y<by;y+=5,k++){g.beginPath();g.moveTo(m,y);g.lineTo(W-m,y);g.stroke();for(let x=m+(k%2?5:0);x<W-m;x+=10){g.beginPath();g.moveTo(x,y);g.lineTo(x,y+5);g.stroke()}}
  else for(let i=0;i<14;i++){g.fillStyle='rgba(60,40,20,.06)';g.fillRect(m+3+(i*29)%(W-2*m-8),wy+8+(i*17)%(wh-12),4,1.5)}
  g.fillStyle=vgrad(g,ey,ey+9,'rgba(40,25,10,.3)','rgba(40,25,10,0)');g.fillRect(m,ey,W-2*m,9);g.restore();
  g.fillStyle=shade(wall,-.32);g.fillRect(m,by-5,W-2*m,5);rr(g,m,wy,W-2*m,wh,2);ink(g);
  // door, windows, awning
  const ws=TS*.23,dcx=W*(o.door==null?.5:o.door);
  for(const fx of o.win2||[])windowArt(g,W*fx,wy+11,ws,{shut:o.shut});
  for(const fx of o.win||[])windowArt(g,W*fx,by-TS*.53,ws,o);
  if(o.awn)awning(g,m+3,by-TS*.53-16,W-2*m-8,o.awn);
  if(o.cols){for(const fx of o.cols){const x=W*fx;rr(g,x-3.5,wy+8,7,wh-12,2,'#fffdf6');ink(g,.8);rr(g,x-5.5,wy+6,11,4,1.5,'#fffdf6');rr(g,x-5.5,by-8,11,4,1.5,'#e8e0d0')}}
  if(!o.nodoor)doorArt(g,dcx,by-1,TS*.3,Math.min(wh*.66,TS*.56),o.doorC||'#8a5230');
  // roof: far slope, near slope, ridge
  rr(g,0,ry0,W,ey-ry0,[9,9,5,5],roof);
  g.save();rr(g,0,ry0,W,ey-ry0,[9,9,5,5]);g.clip();
  g.fillStyle=shade(roof,.2);g.fillRect(0,ry0,W,rm-ry0);
  g.fillStyle=vgrad(g,rm,ey,shade(roof,.02),shade(roof,-.16));g.fillRect(0,rm,W,ey-rm);
  shingles(g,0,ry0,W,rm-ry0,'rgba(0,0,0,.07)');shingles(g,0,rm,W,ey-rm,'rgba(0,0,0,.15)');
  g.fillStyle='rgba(0,0,0,.1)';g.fillRect(0,ry0,5,ey-ry0);g.fillRect(W-5,ry0,5,ey-ry0);g.restore();
  g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=2.4;g.beginPath();g.moveTo(3,rm);g.lineTo(W-3,rm);g.stroke();
  rr(g,0,ry0,W,ey-ry0,[9,9,5,5]);ink(g,1.3);
  if(o.dormer){const x=W*o.dormer;g.beginPath();g.moveTo(x-11,ey-3);g.lineTo(x-11,rm+10);g.lineTo(x,rm+1);g.lineTo(x+11,rm+10);g.lineTo(x+11,ey-3);g.closePath();g.fillStyle=shade(wall,-.04);g.fill();ink(g,1);windowArt(g,x,rm+11,9,{})}
  if(o.chim){const x=W*(o.chimX||.76);rr(g,x,ry0-10,13,rm-ry0+8,1.5,vgrad(g,ry0-10,rm,'#c98a6e','#a06a52'));ink(g,1);g.strokeStyle='rgba(0,0,0,.15)';for(let y=ry0-5;y<rm-3;y+=5){g.beginPath();g.moveTo(x,y);g.lineTo(x+13,y);g.stroke()}rr(g,x-2,ry0-13,17,5,2,'#7c5140');ink(g,1)}
  if(o.sign)badge(g,W/2,(rm+ey)/2+1,TS*.25,o.sign)}
function fence(g,x,y,w,h,gate){const post=(px,py)=>{rr(g,px-2.5,py-9,5,12,1.5,'#b98a55');ink(g,.8)};g.strokeStyle='#d9b27c';g.lineWidth=2.2;
  for(const off of[-5,-1]){g.beginPath();g.moveTo(x,y+off);g.lineTo(x+w,y+off);g.moveTo(x,y+h+off);if(gate){g.lineTo(x+w*.5-11,y+h+off);g.moveTo(x+w*.5+11,y+h+off)}g.lineTo(x+w,y+h+off);g.stroke()}
  g.strokeStyle='#c9a06a';g.beginPath();g.moveTo(x,y-3);g.lineTo(x,y+h-3);g.moveTo(x+w,y-3);g.lineTo(x+w,y+h-3);g.stroke();
  const nx=Math.round(w/17),ny=Math.round(h/17);for(let i=0;i<=nx;i++){post(x+i*w/nx,y);if(!gate||Math.abs(i*w/nx-w/2)>12)post(x+i*w/nx,y+h)}for(let j=1;j<ny;j++){post(x,y+j*h/ny);post(x+w,y+j*h/ny)}}
function pen(g,W,H,o){rr(g,2,2,W-4,H-4,9,shade(o.ground,-.12));rr(g,4,4,W-8,H-8,7,o.ground);
  for(let i=0;i<34;i++){const px=9+(i*53)%(W-18),py=10+(i*31)%(H-18);g.strokeStyle=i%2?'rgba(255,255,255,.3)':'rgba(60,90,30,.22)';g.lineWidth=1.3;g.beginPath();g.moveTo(px-2,py);g.lineTo(px,py-4);g.lineTo(px+2,py);g.stroke()}
  if(o.hives){for(let i=0;i<2;i++){const x=11+i*5,y=16+i*34;rr(g,x+2,y+22,26,6,3,'rgba(20,45,20,.22)');rr(g,x,y,26,24,3,vgrad(g,y,y+24,'#ffe08a','#e9b84c'));ink(g,1);g.fillStyle='rgba(120,80,20,.35)';g.fillRect(x,y+8,26,1.6);g.fillRect(x,y+15,26,1.6);rr(g,x-2.5,y-5,31,7,2.5,'#c8963e');ink(g,1);rr(g,x+9,y+18,8,4,2,'#4a3424')}em(g,'🌼',W-17,H-18,13);em(g,'🌸',W-36,20,12);em(g,'🌷',W-20,36,12)}
  else{rr(g,W-34,H-24,24,9,3,'#8a6a4a');rr(g,W-32,H-22,20,5,2,o.trough||'#7cc7ea');g.save();g.translate(4,2);house(g,TS*1.1,TS*.98,{wall:o.wall,roof:o.roof,wh:TS*.5,lift:8,tex:'plank',doorC:'#5a3a22'});g.restore()}
  fence(g,6,10,W-12,H-16,1)}
function treeArt(g,cx,by,r,pal,apples){g.beginPath();g.ellipse(cx+3,by,r*.95,r*.36,0,0,7);g.fillStyle='rgba(15,40,20,.28)';g.fill();
  rr(g,cx-r*.16,by-r*1.05,r*.32,r*1.05,2,'#7a4e2c');g.fillStyle='rgba(0,0,0,.2)';g.fillRect(cx,by-r*1.05,r*.16,r*1.05);
  const bl=[[0,-1.62,.92],[-.62,-1.22,.72],[.62,-1.22,.72],[0,-1.05,.78]];
  for(const b of bl){g.beginPath();g.arc(cx+b[0]*r+1.5,by+b[1]*r+2.5,b[2]*r,0,7);g.fillStyle=pal[0];g.fill()}
  for(const b of bl){g.beginPath();g.arc(cx+b[0]*r,by+b[1]*r,b[2]*r,0,7);g.fillStyle=pal[1];g.fill()}
  for(const b of bl){g.beginPath();g.arc(cx+b[0]*r-b[2]*r*.25,by+b[1]*r-b[2]*r*.28,b[2]*r*.58,0,7);g.fillStyle=pal[2];g.fill()}
  if(apples)for(const a of[[-.55,-1.1],[.5,-1.35],[.1,-.85],[-.15,-1.75],[.68,-.95]]){const x=cx+a[0]*r,y=by+a[1]*r;g.beginPath();g.arc(x,y,r*.15,0,7);g.fillStyle='#e23b3b';g.fill();g.beginPath();g.arc(x-r*.04,y-r*.05,r*.05,0,7);g.fillStyle='rgba(255,255,255,.7)';g.fill()}}
function pineArt(g,cx,by,r,pal){g.beginPath();g.ellipse(cx+3,by,r*.8,r*.3,0,0,7);g.fillStyle='rgba(15,40,20,.28)';g.fill();rr(g,cx-r*.13,by-r*.6,r*.26,r*.6,2,'#6b4326');
  for(let i=0;i<3;i++){const y=by-r*.45-i*r*.62,w=r*(1-.2*i);g.beginPath();g.moveTo(cx-w,y);g.lineTo(cx,y-r*1.05);g.lineTo(cx+w,y);g.closePath();g.fillStyle=pal[1];g.fill();g.beginPath();g.moveTo(cx-w,y);g.lineTo(cx,y-r*1.05);g.lineTo(cx-w*.1,y);g.closePath();g.fillStyle=pal[2];g.fill()}}
const LEAF=['#2f7a3a','#4fa84a','#7ccf62'],DEEP=['#1f5a30','#327d3e','#449650'],PINE=['#1f5a30','#2f7d4a','#4a9a5e'];
const HS={
 cottage:{wall:'#fbeed2',roof:'#d9654f',win:[.2,.8],chim:1,shut:'#5f9a6a',box:1},
 townhouse:{wall:'#f3e6d0',roof:'#5f7fb8',wh:TS*1.3,win:[.2,.8],win2:[.2,.5,.8],lift:20,tex:'brick',shut:'#3f5f95',box:1,chim:1},
 villa:{wall:'#fff6e6',roof:'#3f9a8a',wh:TS*.98,win:[.13,.31,.69,.87],chim:1,shut:'#2f7a6c',box:1,dormer:.27,cols:[.4,.6]},
 bakery:{wall:'#fbe3c6',roof:'#c9773f',win:[.17,.83],sign:'🍞',chim:1,awn:'#e4874f'},
 dairy:{wall:'#eef7fd',roof:'#6aa7d8',win:[.17,.83],sign:'🥛',chim:1,awn:'#6aa7d8',tex:'plank'},
 diner:{wall:'#ffe9e4',roof:'#d64d6a',win:[.17,.83],sign:'🍔',chim:1,awn:'#d64d6a'},
 loom:{wall:'#f3e8fa',roof:'#8d6bc4',win:[.2,.8],sign:'🧶',chim:1,awn:'#8d6bc4',tex:'plank'},
 school:{wall:'#ffe9a8',roof:'#b5523b',win:[.14,.31,.69,.86],sign:'🔔',tex:'brick',dormer:.5},
 clinic:{wall:'#ffffff',roof:'#5bb8a6',win:[.14,.31,.69,.86],sign:'🩺',awn:'#5bb8a6'},
 library:{wall:'#efe2cf',roof:'#6b4f8a',win:[.14,.86],sign:'📚',cols:[.3,.42,.58,.7],tex:'brick'},
 // stand-ins until the side activities supply their own pictures
 dig:{wall:'#d8c7a0',roof:'#8a6a3a',win:[.2,.8],sign:'⛏️',tex:'plank'},puzzle:{wall:'#e6f0ff',roof:'#4f6fd0',win:[.2,.8],sign:'🧩'}
};
const ART={
 field:()=>mk(2,2,0,(g,W,H)=>{rr(g,1,3,W-2,H-3,10,'rgba(20,45,20,.18)');rr(g,1,1,W-2,H-3,10,'#6b4226');rr(g,4,4,W-8,H-9,7,vgrad(g,4,H,'#a06c40','#8a5a34'));
  g.save();rr(g,4,4,W-8,H-9,7);g.clip();for(let y=14;y<H;y+=27){g.fillStyle='rgba(50,25,8,.28)';g.fillRect(4,y+12,W-8,7);g.fillStyle='rgba(255,220,170,.13)';g.fillRect(4,y+9,W-8,3)}
  for(let i=0;i<16;i++){g.fillStyle='rgba(255,230,190,.25)';g.beginPath();g.arc(8+(i*47)%(W-16),8+(i*29)%(H-18),1.3,0,7);g.fill()}g.restore();rr(g,1,1,W-2,H-3,10);ink(g,1.2)}),
 hall:()=>mk(3,3,56,(g,W,H)=>{house(g,W,H,{wall:'#f6f1e7',roof:'#49607a',wh:TS*1.18,win:[.12,.88],win2:[.12,.28,.72,.88],lift:16,cols:[.34,.44,.56,.66],doorC:'#49607a'});
  const by=H-3,wy=by-TS*1.18;g.beginPath();g.moveTo(W*.3,wy+9);g.lineTo(W/2,wy-9);g.lineTo(W*.7,wy+9);g.closePath();g.fillStyle='#fffdf6';g.fill();ink(g,1.1);em(g,'🍎',W/2,wy+2,10);
  rr(g,W/2-16,-42,32,52,[3,3,0,0],vgrad(g,-42,10,'#fffdf6','#e6dfd0'));ink(g,1.1);g.beginPath();g.moveTo(W/2-21,-40);g.lineTo(W/2,-60);g.lineTo(W/2+21,-40);g.closePath();g.fillStyle='#49607a';g.fill();ink(g,1.1);
  g.beginPath();g.arc(W/2,-22,10.5,0,7);g.fillStyle='#fff';g.fill();g.strokeStyle='#4a3424';g.lineWidth=1.8;g.stroke();g.beginPath();g.moveTo(W/2,-22);g.lineTo(W/2,-29);g.moveTo(W/2,-22);g.lineTo(W/2+5,-20);g.stroke();
  g.strokeStyle='#4a3424';g.lineWidth=1.5;g.beginPath();g.moveTo(W/2,-60);g.lineTo(W/2,-70);g.stroke();g.fillStyle='#e4574f';g.beginPath();g.moveTo(W/2,-70);g.lineTo(W/2+11,-66.5);g.lineTo(W/2,-63);g.fill()}),
 barn:()=>mk(3,3,30,(g,W,H)=>{const by=H-3,m=6,fy=by-TS*1.3;groundShadow(g,m,-14,W-2*m,by+14);
  rr(g,2,-18,W-4,fy+44,[10,10,4,4],'#7d8695');g.save();rr(g,2,-18,W-4,fy+44,[10,10,4,4]);g.clip();g.fillStyle='rgba(255,255,255,.16)';g.fillRect(2,-18,W-4,(fy+44)*.4);shingles(g,2,-18,W-4,fy+44,'rgba(0,0,0,.14)');g.restore();rr(g,2,-18,W-4,fy+44,[10,10,4,4]);ink(g,1.3);
  const face=()=>{g.beginPath();g.moveTo(m,by);g.lineTo(m,fy+24);g.lineTo(m+20,fy+2);g.lineTo(W/2,fy-14);g.lineTo(W-m-20,fy+2);g.lineTo(W-m,fy+24);g.lineTo(W-m,by);g.closePath()};
  face();g.fillStyle=vgrad(g,fy-14,by,'#d9554a','#b83a32');g.fill();g.save();face();g.clip();g.strokeStyle='rgba(60,10,10,.16)';g.lineWidth=1;for(let x=m+7;x<W-m;x+=7){g.beginPath();g.moveTo(x,fy-14);g.lineTo(x,by);g.stroke()}g.fillStyle='rgba(60,10,10,.3)';g.fillRect(m,by-5,W-2*m,5);g.restore();
  g.strokeStyle='#fffdf6';g.lineWidth=3.5;g.beginPath();g.moveTo(m,fy+24);g.lineTo(m+20,fy+2);g.lineTo(W/2,fy-14);g.lineTo(W-m-20,fy+2);g.lineTo(W-m,fy+24);g.stroke();face();ink(g,1.2);
  const dw=52,dh=46,x=W/2-dw/2,y=by-1-dh;rr(g,x-3,y-3,dw+6,dh+3,2,'#fffdf6');ink(g,1);rr(g,x,y,dw,dh,1,'#a8332c');g.strokeStyle='#fffdf6';g.lineWidth=3;g.beginPath();g.moveTo(x,y);g.lineTo(x+dw/2,y+dh);g.lineTo(x+dw,y);g.moveTo(x,y+dh);g.lineTo(x+dw/2,y);g.lineTo(x+dw,y+dh);g.moveTo(W/2,y);g.lineTo(W/2,y+dh);g.stroke();
  rr(g,W/2-10,fy+6,20,17,[10,10,2,2],'#fffdf6');ink(g,1);rr(g,W/2-7,fy+9,14,14,[7,7,1,1],'#5a2a22');em(g,'🌾',W/2,fy+17,9)}),
 mill:()=>mk(2,2,44,(g,W,H)=>{const by=H-3,cx=W/2;g.beginPath();g.ellipse(cx+6,by-2,36,10,0,0,7);g.fillStyle='rgba(20,45,20,.24)';g.fill();
  const tw=()=>{g.beginPath();g.moveTo(cx-31,by);g.lineTo(cx-20,4);g.lineTo(cx+20,4);g.lineTo(cx+31,by);g.closePath()};tw();const q=g.createLinearGradient(cx-31,0,cx+31,0);q.addColorStop(0,'#fbf4e4');q.addColorStop(.6,'#ece2cc');q.addColorStop(1,'#cfc3a8');g.fillStyle=q;g.fill();
  g.save();tw();g.clip();g.strokeStyle='rgba(90,70,40,.22)';g.lineWidth=1;for(let i=0;i<16;i++){const x=cx-26+(i*23)%50,y=12+(i*19)%(by-22);g.strokeRect(x,y,9,5)}g.fillStyle='rgba(60,40,20,.25)';g.fillRect(cx-31,by-5,62,5);g.restore();tw();ink(g,1.3);
  doorArt(g,cx,by-1,15,27,'#8a5230');windowArt(g,cx,by-56,10,{});
  g.beginPath();g.moveTo(cx-25,6);g.quadraticCurveTo(cx-18,-30,cx,-36);g.quadraticCurveTo(cx+18,-30,cx+25,6);g.closePath();g.fillStyle=vgrad(g,-36,6,'#b9744a','#8b5234');g.fill();ink(g,1.3);g.strokeStyle='rgba(0,0,0,.13)';g.lineWidth=1;for(const k of[-.5,0,.5]){g.beginPath();g.moveTo(cx+k*40,5);g.quadraticCurveTo(cx+k*20,-22,cx,-35);g.stroke()}}),
 market:()=>mk(2,2,12,(g,W,H)=>{const by=H-3;groundShadow(g,6,8,W-12,by-8);rr(g,8,20,5,by-22,2,'#8a5f36');rr(g,W-13,20,5,by-22,2,'#8a5f36');
  rr(g,5,by-40,W-10,38,3,vgrad(g,by-40,by,'#d9a868','#b98448'));ink(g,1.2);g.strokeStyle='rgba(60,30,10,.2)';g.lineWidth=1;for(let x=14;x<W-8;x+=10){g.beginPath();g.moveTo(x,by-32);g.lineTo(x,by-2);g.stroke()}rr(g,3,by-44,W-6,9,3,'#ecc58a');ink(g,1.1);
  em(g,'🍎',W*.2,by-52,15);em(g,'🥕',W*.38,by-52,15);em(g,'🧺',W*.6,by-53,17);em(g,'🍞',W*.82,by-52,15);
  const n=8,sw=W/n;for(let i=0;i<n;i++){g.fillStyle=i%2?'#fffdf6':'#e4574f';g.beginPath();g.moveTo(i*sw+5,-8);g.lineTo((i+1)*sw+(i===n-1?-5:5),-8);g.lineTo((i+1)*sw,24);g.lineTo(i*sw,24);g.closePath();g.fill();g.beginPath();g.arc(i*sw+sw/2,24,sw/2,0,Math.PI);g.fill()}
  g.fillStyle='rgba(0,0,0,.12)';g.fillRect(2,28,W-4,4);g.strokeStyle=INK;g.lineWidth=1.2;g.beginPath();g.moveTo(5,-8);g.lineTo(W-5,-8);g.stroke();rr(g,W/2-20,by-27,40,15,3,'#fffaf0');ink(g,1);g.fillStyle='#4a3424';g.font='800 9px ui-rounded,system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('ORDERS',W/2,by-19)}),
 coop:()=>mk(3,2,14,(g,W,H)=>pen(g,W,H,{ground:'#eedb92',wall:'#fbeed2',roof:'#c8453c',trough:'#f1e2a0'})),
 pasture:()=>mk(3,3,14,(g,W,H)=>pen(g,W,H,{ground:'#a6dc76',wall:'#fffdf6',roof:'#6d7480'})),
 fold:()=>mk(3,3,14,(g,W,H)=>pen(g,W,H,{ground:'#c2e28e',wall:'#e9dccb',roof:'#8b6b4a'})),
 apiary:()=>mk(2,2,10,(g,W,H)=>pen(g,W,H,{ground:'#b6e288',hives:1})),
 park:()=>mk(3,3,30,(g,W,H)=>{rr(g,2,2,W-4,H-4,18,'#7fc45a');rr(g,5,5,W-10,H-10,15,'#aee37f');g.strokeStyle='#e0cb98';g.lineWidth=13;g.beginPath();g.arc(W/2,H/2,37,0,7);g.moveTo(W/2,H-5);g.lineTo(W/2,H/2+37);g.stroke();g.strokeStyle='#f0e0b8';g.lineWidth=9;g.beginPath();g.arc(W/2,H/2,37,0,7);g.moveTo(W/2,H-5);g.lineTo(W/2,H/2+37);g.stroke();
  g.beginPath();g.ellipse(W/2,H/2+6,26,19,0,0,7);g.fillStyle='#cfd6dc';g.fill();ink(g,1.1);g.beginPath();g.ellipse(W/2,H/2+5,21,14.5,0,0,7);g.fillStyle='#7ccbee';g.fill();em(g,'⛲',W/2,H/2-9,34);
  treeArt(g,22,36,13,LEAF);treeArt(g,W-22,36,13,LEAF);em(g,'🌷',20,H-22,14);em(g,'🌼',W-20,H-22,14);em(g,'🌸',35,H-14,11);em(g,'🌷',W-36,H-13,11)}),
 tree:()=>mk(1,1,34,(g,W,H)=>treeArt(g,W/2,H-9,16,LEAF,1)),
 pine:()=>mk(1,1,40,(g,W,H)=>pineArt(g,W/2,H-9,17,PINE)),
 flowers:()=>mk(1,1,6,(g,W,H)=>{rr(g,4,13,W-8,H-17,9,'#6b4226');rr(g,6,15,W-12,H-22,7,'#8a5a35');em(g,'🌷',15,21,16);em(g,'🌼',32,23,16);em(g,'🌸',23,33,14);ink(g,0)}),
 bench:()=>mk(1,1,4,(g,W,H)=>{rr(g,6,H-11,W-10,6,3,'rgba(20,45,20,.24)');g.fillStyle='#5f4226';g.fillRect(9,H-24,4,14);g.fillRect(W-13,H-24,4,14);for(let i=0;i<3;i++){rr(g,5,H-43+i*7,W-10,5.5,2,i<2?'#d1a26a':'#b98a55');ink(g,.8)}rr(g,4,H-23,W-8,7,2.5,'#c99a62');ink(g,.9)}),
 lamp:()=>mk(1,1,30,(g,W,H)=>{g.beginPath();g.ellipse(W/2+2,H-8,10,4,0,0,7);g.fillStyle='rgba(20,45,20,.26)';g.fill();const q=g.createRadialGradient(W/2,-12,2,W/2,-12,24);q.addColorStop(0,'rgba(255,232,150,.85)');q.addColorStop(1,'rgba(255,232,150,0)');g.fillStyle=q;g.fillRect(W/2-24,-36,48,48);
  rr(g,W/2-2,-6,4,H-4,2,'#3d4652');rr(g,W/2-6,H-13,12,6,2.5,'#3d4652');rr(g,W/2-7,-21,14,15,4,'#ffeeb0');ink(g,1);rr(g,W/2-9,-25,18,6,2.5,'#3d4652')}),
 fountain:()=>mk(2,2,14,(g,W,H)=>{g.beginPath();g.ellipse(W/2+3,H/2+15,42,30,0,0,7);g.fillStyle='rgba(20,45,20,.22)';g.fill();g.beginPath();g.ellipse(W/2,H/2+10,41,30,0,0,7);g.fillStyle='#d9dfe4';g.fill();ink(g,1.2);g.beginPath();g.ellipse(W/2,H/2+8,34,23.5,0,0,7);g.fillStyle=vgrad(g,H/2-16,H/2+32,'#9adcf7','#5fb6e2');g.fill();ink(g,.9);
  g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=1.6;g.beginPath();g.ellipse(W/2,H/2+12,22,12,0,.3,2.4);g.stroke();em(g,'⛲',W/2,H/2-10,46)}),
 pond:()=>mk(2,2,4,(g,W,H)=>{g.beginPath();g.ellipse(W/2,H/2+1,45,38,0,0,7);g.fillStyle='#78b955';g.fill();g.beginPath();g.ellipse(W/2,H/2,40,33,0,0,7);g.fillStyle='#c9b98a';g.fill();g.beginPath();g.ellipse(W/2,H/2+1,37,30,0,0,7);g.fillStyle=vgrad(g,H/2-30,H/2+30,'#8ad4f2','#56a9d8');g.fill();ink(g,.9);
  g.strokeStyle='rgba(255,255,255,.6)';g.lineWidth=1.8;g.beginPath();g.arc(W/2-12,H/2+8,9,3.4,5);g.moveTo(W/2+18,H/2+12);g.arc(W/2+12,H/2+12,6,0,1.4);g.stroke();
  for(const p of[[20,H-24],[W-24,22]]){g.beginPath();g.arc(p[0],p[1],6,.5,6);g.lineTo(p[0],p[1]);g.fillStyle='#4fa63f';g.fill()}em(g,'🦆',W/2+8,H/2-7,20);em(g,'🌿',13,H-16,14)})
};
ART.path=()=>pathSpr(0);
const SPRC={};
function spr(t){if(SPRC[t])return SPRC[t];const d=B[t];return SPRC[t]=ART[t]?ART[t]():mk(d.w,d.h,(HS[t].lift||14)+16,(g,W,H)=>house(g,W,H,HS[t]))}
const THUMB={};function thumb(t){return THUMB[t]||(THUMB[t]=(t==='path'?pathSpr(0):spr(t)).c.toDataURL())}
// paths join their neighbours: mask bits 1=north 2=east 4=south 8=west
const PATHC={};
function pathSpr(mask){if(PATHC[mask])return PATHC[mask];const N=mask&1,E_=mask&2,S_=mask&4,W_=mask&8;
  return PATHC[mask]=mk(1,1,0,(g,W,H)=>{const sh=(i,col)=>{const x=W_?-1:i,y=N?-1:i,x1=E_?W+1:W-i,y1=S_?H+1:H-i,r=11-i;rr(g,x,y,x1-x,y1-y,[N||W_?0:r,N||E_?0:r,S_||E_?0:r,S_||W_?0:r],col)};
    sh(2,'#c7a96f');sh(5,'#efdfb6');g.save();sh(5);g.clip();for(let i=0;i<9;i++){g.beginPath();g.ellipse(5+(i*37+mask*7)%39,6+(i*23+mask*5)%37,2.6,1.9,i,0,7);g.fillStyle=i%3?'rgba(170,135,80,.28)':'rgba(255,255,255,.4)';g.fill()}g.restore()})}
let BUSH=null;
function bush(){return BUSH||(BUSH=mk(1,1,10,(g,W,H)=>{g.beginPath();g.ellipse(W/2+2,H-12,19,6,0,0,7);g.fillStyle='rgba(15,40,20,.25)';g.fill();for(const b of[[-10,-16,11],[8,-17,12],[0,-24,11]]){g.beginPath();g.arc(W/2+b[0],H+b[1],b[2],0,7);g.fillStyle='#3f9145';g.fill()}for(const b of[[-11,-18,7],[6,-20,8],[-1,-27,7]]){g.beginPath();g.arc(W/2+b[0],H+b[1],b[2],0,7);g.fillStyle='#6cc25a';g.fill()}}))}
function pattern(g,size,base,fn){const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');x.fillStyle=base;x.fillRect(0,0,size,size);
  // draw everything nine times, shifted by one tile, so shapes that cross an edge wrap round
  for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){x.save();x.translate(ox*size,oy*size);fn(x,size);x.restore()}return g.createPattern(c,'repeat')}
function grassPat(g){return pattern(g,384,'#8fd063',(x,S)=>{
  for(let i=0;i<22;i++){const px=(i*149)%S,py=(i*211+i*i*7)%S,r=38+(i%5)*12,q=x.createRadialGradient(px,py,0,px,py,r);q.addColorStop(0,i%2?'rgba(190,240,130,.3)':'rgba(60,140,60,.16)');q.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=q;x.fillRect(px-r,py-r,2*r,2*r)}
  x.lineWidth=1.4;x.lineCap='round';for(let i=0;i<150;i++){const px=(i*89+i*i)%S,py=(i*137+i*i*3)%S;x.strokeStyle=i%3?'rgba(50,125,50,.3)':'rgba(215,250,160,.45)';x.beginPath();x.moveTo(px-2.5,py);x.lineTo(px-1,py-5);x.moveTo(px,py);x.lineTo(px,py-6.5);x.moveTo(px+2.5,py);x.lineTo(px+1.5,py-5);x.stroke()}
  for(let i=0;i<16;i++){const px=(i*197+31)%S,py=(i*113+57)%S,c=['#fff','#fff3a8','#ffc1d6'][i%3];for(let k=0;k<5;k++){x.beginPath();x.arc(px+Math.cos(k*1.257)*2.2,py+Math.sin(k*1.257)*2.2,1.3,0,7);x.fillStyle=c;x.fill()}x.beginPath();x.arc(px,py,1.1,0,7);x.fillStyle='#f2b33d';x.fill()}})}
function forestPat(g){return pattern(g,384,'#245c33',(x,S)=>{const T=[];for(let j=0;j<6;j++)for(let i=0;i<6;i++)T.push([i*64+((j%2)?34:6)+((i*7+j*3)%9),j*64+52+((i*5+j*11)%13),(i+j)%4]);
  T.sort((a,b)=>a[1]-b[1]);for(const t of T){if(t[2]===3)pineArt(x,t[0],t[1],25,PINE);else treeArt(x,t[0],t[1],23+t[2]*2,DEEP)}})}
