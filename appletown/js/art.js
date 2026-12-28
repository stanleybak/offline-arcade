'use strict';
// All pictures are drawn here in code. Goods and animals use the device's emoji.
const TS=48,SC=2,EF='"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const ECACHE={};
function emo(e){let c=ECACHE[e];if(c)return c;c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d');g.font='64px '+EF;g.textAlign='center';g.textBaseline='middle';g.fillText(e,48,52);return ECACHE[e]=c}
function em(g,e,x,y,s){const k=s*.75;g.drawImage(emo(e),x-k,y-k,k*2,k*2)}
function mk(w,h,lift,fn){const P=6,c=document.createElement('canvas');c.width=(w*TS+2*P)*SC;c.height=(h*TS+lift+2*P)*SC;const g=c.getContext('2d');g.scale(SC,SC);g.translate(P,P+lift);g.lineJoin=g.lineCap='round';fn(g,w*TS,h*TS);return{c,ox:P,oy:P+lift,w:c.width/SC,h:c.height/SC}}
function rr(g,x,y,w,h,r,f){g.beginPath();g.roundRect(x,y,w,h,r);if(f){g.fillStyle=f;g.fill()}}
function house(g,W,H,o){
 const wh=o.wh||TS*.78,m=4,ry1=H-wh-m,ry0=-(o.lift||14);
 rr(g,m-3,H-11,W-2*m+6,12,6,'rgba(20,40,20,.25)');
 rr(g,m,ry1-2,W-2*m,wh+2,3,o.wall);
 g.fillStyle='rgba(0,0,0,.13)';g.fillRect(m,H-m-6,W-2*m,6);
 const dw=TS*.3,dh=Math.min(wh*.62,TS*.52),dx=W*(o.door==null?.5:o.door)-dw/2;
 if(!o.nodoor){rr(g,dx-2,H-m-dh-2,dw+4,dh+2,[6,6,0,0],'#fff');rr(g,dx,H-m-dh,dw,dh,[5,5,0,0],o.doorC||'#7a4b2a');g.fillStyle='#f3d27a';g.beginPath();g.arc(dx+dw-5,H-m-dh/2,1.8,0,7);g.fill()}
 const ws=TS*.22,win=(fx,wy)=>{const x=W*fx-ws/2;rr(g,x-2,wy-2,ws+4,ws+4,3,'#fff');rr(g,x,wy,ws,ws,2,'#9fd6f5');g.fillStyle='#fff';g.fillRect(x+ws/2-1,wy,2,ws);g.fillRect(x,wy+ws/2-1,ws,2)};
 for(const fx of o.win||[])win(fx,H-m-TS*.5);
 for(const fx of o.win2||[])win(fx,H-m-wh+7);
 g.save();rr(g,0,ry0,W,ry1-ry0+5,[9,9,4,4]);g.fillStyle=o.roof;g.fill();g.clip();
 g.fillStyle='rgba(255,255,255,.17)';g.fillRect(0,ry0,W,(ry1-ry0)*.42);
 g.strokeStyle='rgba(0,0,0,.1)';g.lineWidth=1;for(let y=ry0+7;y<ry1+5;y+=7){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
 g.restore();
 g.fillStyle='rgba(0,0,0,.22)';g.fillRect(m,ry1+5,W-2*m,3);
 if(o.chim){rr(g,W*.74,ry0-9,12,22,2,'#a8705a');rr(g,W*.74-2,ry0-11,16,5,2,'#7c5140')}
 if(o.sign){const r=TS*.29,cx=W/2,cy=ry1-r*.5;g.beginPath();g.arc(cx,cy+2,r+2,0,7);g.fillStyle='rgba(0,0,0,.2)';g.fill();g.beginPath();g.arc(cx,cy,r+1,0,7);g.fillStyle='#fffaf0';g.fill();em(g,o.sign,cx,cy,r*1.25)}
}
function fence(g,x,y,w,h){g.strokeStyle='#b98a55';g.lineWidth=3;g.strokeRect(x,y,w,h);g.fillStyle='#8a5f36';
 for(let i=0;i<=w;i+=w/Math.round(w/18)){g.fillRect(x+i-2,y-5,4,9);g.fillRect(x+i-2,y+h-5,4,9)}for(let j=h/Math.round(h/18);j<h-1;j+=h/Math.round(h/18)){g.fillRect(x-2,y+j-5,4,9);g.fillRect(x+w-2,y+j-5,4,9)}}
function pen(g,W,H,o){rr(g,3,3,W-6,H-6,8,o.ground);g.fillStyle='rgba(255,255,255,.18)';for(let i=0;i<26;i++){g.beginPath();g.arc(8+(i*53)%(W-16),8+(i*31)%(H-16),1.6,0,7);g.fill()}
 fence(g,5,8,W-10,H-14);
 if(o.hives){for(let i=0;i<2;i++){const x=10+i*4,y=14+i*34;rr(g,x,y,26,24,3,'#f3d27a');g.fillStyle='rgba(120,80,20,.35)';g.fillRect(x,y+8,26,2);g.fillRect(x,y+15,26,2);rr(g,x-2,y-4,30,6,2,'#c8963e');g.fillStyle='#4a3424';g.fillRect(x+10,y+19,6,3)}em(g,'🌼',W-16,H-16,13);em(g,'🌸',W-34,18,12)}
 else{g.save();g.translate(7,4);house(g,TS*1.05,TS*.95,{wall:o.wall,roof:o.roof,wh:TS*.48,lift:6});g.restore()}}
const HS={
 cottage:{wall:'#f6e7c8',roof:'#d9654f',win:[.2,.8],chim:1},
 townhouse:{wall:'#f2ead8',roof:'#5f7fb8',wh:TS*1.28,win:[.2,.8],win2:[.2,.5,.8],lift:20},
 villa:{wall:'#fff3e0',roof:'#3f9a8a',wh:TS*.95,win:[.14,.32,.68,.86],chim:1},
 bakery:{wall:'#f7dcc0',roof:'#c9773f',win:[.17,.83],sign:'🍞',chim:1},
 mill:{wall:'#ece4d2',roof:'#8b6b4a',win:[.22,.78],wh:TS*.9},
 dairy:{wall:'#eaf4fb',roof:'#6aa7d8',win:[.17,.83],sign:'🥛',chim:1},
 diner:{wall:'#ffe6e2',roof:'#d64d6a',win:[.17,.83],sign:'🍔',chim:1},
 loom:{wall:'#efe3f7',roof:'#8d6bc4',win:[.2,.8],sign:'🧶',chim:1},
 school:{wall:'#ffe9a8',roof:'#b5523b',win:[.15,.32,.68,.85],sign:'🔔'},
 clinic:{wall:'#ffffff',roof:'#5bb8a6',win:[.15,.32,.68,.85],sign:'🩺'},
 library:{wall:'#e9dccb',roof:'#6b4f8a',win:[.15,.32,.68,.85],sign:'📚'}
};
const ART={
 field:()=>mk(2,2,0,(g,W,H)=>{rr(g,2,2,W-4,H-4,9,'#7a4e2c');rr(g,5,5,W-10,H-10,6,'#96643b');g.strokeStyle='rgba(60,30,10,.32)';g.lineWidth=3;for(let y=30;y<H-6;y+=27){g.beginPath();g.moveTo(11,y);g.lineTo(W-11,y);g.stroke()}}),
 path:()=>mk(1,1,0,(g,W,H)=>{g.fillStyle='#e7d3a6';g.fillRect(-.5,-.5,W+1,H+1);g.fillStyle='rgba(150,110,60,.28)';for(let i=0;i<8;i++){g.beginPath();g.arc(4+(i*37)%41,5+(i*23)%39,1.6,0,7);g.fill()}}),
 hall:()=>mk(3,3,50,(g,W,H)=>{house(g,W,H,{wall:'#f4efe6',roof:'#49607a',wh:TS*1.15,win:[.14,.3,.7,.86],win2:[.14,.3,.7,.86],lift:16});
  rr(g,W/2-17,-44,34,58,[4,4,0,0],'#f4efe6');rr(g,W/2-21,-50,42,10,3,'#49607a');g.beginPath();g.arc(W/2,-22,11,0,7);g.fillStyle='#fff';g.fill();g.strokeStyle='#4a3424';g.lineWidth=2;g.stroke();g.beginPath();g.moveTo(W/2,-22);g.lineTo(W/2,-29);g.moveTo(W/2,-22);g.lineTo(W/2+5,-20);g.stroke();
  g.fillStyle='#4a3424';g.fillRect(W/2-1,-66+10,2,8);em(g,'🍎',W/2,H-TS*1.15-18,20)}),
 barn:()=>mk(3,3,26,(g,W,H)=>{house(g,W,H,{wall:'#c8453c',roof:'#6d7480',wh:TS*1.2,nodoor:1,lift:16});const dw=50,dh=44,x=W/2-dw/2,y=H-4-dh;rr(g,x-3,y-3,dw+6,dh+3,3,'#fff');rr(g,x,y,dw,dh,2,'#a8332c');g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.moveTo(x,y);g.lineTo(x+dw,y+dh);g.moveTo(x+dw,y);g.lineTo(x,y+dh);g.moveTo(W/2,y);g.lineTo(W/2,y+dh);g.stroke();rr(g,W/2-9,H-TS*1.2+2,18,14,[9,9,2,2],'#fff');rr(g,W/2-6,H-TS*1.2+5,12,11,[6,6,1,1],'#5a2a22')}),
 market:()=>mk(2,2,10,(g,W,H)=>{rr(g,3,H-12,W-6,12,6,'rgba(20,40,20,.25)');g.fillStyle='#8a5f36';g.fillRect(8,22,5,H-30);g.fillRect(W-13,22,5,H-30);
  rr(g,6,H-42,W-12,36,4,'#c9945a');rr(g,6,H-42,W-12,8,3,'#e6b97c');em(g,'📦',W*.28,H-54,17);em(g,'🧺',W*.52,H-54,17);em(g,'🍎',W*.75,H-52,14);
  g.save();rr(g,0,-4,W,34,[10,10,2,2]);g.clip();for(let i=0;i<8;i++){g.fillStyle=i%2?'#fff':'#e4574f';g.fillRect(i*W/8,-4,W/8+1,34)}g.restore();
  for(let i=0;i<8;i++){g.beginPath();g.arc(i*W/8+W/16,30,W/16,0,Math.PI);g.fillStyle=i%2?'#fff':'#e4574f';g.fill()}}),
 coop:()=>mk(3,2,10,(g,W,H)=>pen(g,W,H,{ground:'#ecd98f',wall:'#f6e7c8',roof:'#c8453c'})),
 pasture:()=>mk(3,3,10,(g,W,H)=>pen(g,W,H,{ground:'#a4db74',wall:'#fff',roof:'#6d7480'})),
 fold:()=>mk(3,3,10,(g,W,H)=>pen(g,W,H,{ground:'#bfe08a',wall:'#e9dccb',roof:'#8b6b4a'})),
 apiary:()=>mk(2,2,10,(g,W,H)=>pen(g,W,H,{ground:'#b3e085',hives:1})),
 park:()=>mk(3,3,14,(g,W,H)=>{rr(g,2,2,W-4,H-4,16,'#a9e07c');g.strokeStyle='#ecd9ae';g.lineWidth=10;g.beginPath();g.arc(W/2,H/2,38,0,7);g.moveTo(W/2,H-4);g.lineTo(W/2,H/2+38);g.stroke();
  g.beginPath();g.arc(W/2,H/2+4,24,0,7);g.fillStyle='rgba(0,0,0,.12)';g.fill();em(g,'⛲',W/2,H/2-6,40);em(g,'🌳',22,20,30);em(g,'🌳',W-22,20,30);em(g,'🌷',20,H-22,15);em(g,'🌼',W-20,H-22,15);em(g,'🌸',36,H-14,12)}),
 tree:()=>mk(1,1,26,(g,W,H)=>{g.beginPath();g.ellipse(W/2,H-9,15,6,0,0,7);g.fillStyle='rgba(20,40,20,.25)';g.fill();em(g,'🌳',W/2,H/2-12,44);em(g,'🍎',W/2-9,H/2-14,8);em(g,'🍎',W/2+8,H/2-6,8);em(g,'🍎',W/2+2,H/2-22,8)}),
 pine:()=>mk(1,1,26,(g,W,H)=>{g.beginPath();g.ellipse(W/2,H-9,13,5,0,0,7);g.fillStyle='rgba(20,40,20,.25)';g.fill();em(g,'🌲',W/2,H/2-12,44)}),
 flowers:()=>mk(1,1,4,(g,W,H)=>{rr(g,5,12,W-10,H-18,8,'#8a5a35');em(g,'🌷',15,22,16);em(g,'🌼',32,24,16);em(g,'🌸',23,34,14)}),
 bench:()=>mk(1,1,4,(g,W,H)=>{g.fillStyle='rgba(20,40,20,.22)';g.fillRect(6,H-12,W-12,5);g.fillStyle='#6b4a2b';g.fillRect(9,H-22,4,12);g.fillRect(W-13,H-22,4,12);rr(g,5,H-28,W-10,8,3,'#b98a55');rr(g,5,H-40,W-10,9,3,'#c99a62')}),
 lamp:()=>mk(1,1,26,(g,W,H)=>{g.beginPath();g.ellipse(W/2,H-8,9,4,0,0,7);g.fillStyle='rgba(20,40,20,.25)';g.fill();g.fillStyle='#3d4652';g.fillRect(W/2-2,-8,4,H-2);rr(g,W/2-6,H-12,12,5,2,'#3d4652');const gr=g.createRadialGradient(W/2,-12,2,W/2,-12,20);gr.addColorStop(0,'rgba(255,230,140,.9)');gr.addColorStop(1,'rgba(255,230,140,0)');g.fillStyle=gr;g.fillRect(W/2-20,-32,40,40);rr(g,W/2-7,-20,14,14,4,'#ffe9a0');rr(g,W/2-9,-23,18,5,2,'#3d4652')}),
 fountain:()=>mk(2,2,10,(g,W,H)=>{g.beginPath();g.ellipse(W/2,H/2+10,40,30,0,0,7);g.fillStyle='#cfd6dc';g.fill();g.beginPath();g.ellipse(W/2,H/2+8,33,24,0,0,7);g.fillStyle='#7ccbee';g.fill();em(g,'⛲',W/2,H/2-8,46)}),
 pond:()=>mk(2,2,0,(g,W,H)=>{g.beginPath();g.ellipse(W/2,H/2,43,36,0,0,7);g.fillStyle='#8fbf6a';g.fill();g.beginPath();g.ellipse(W/2,H/2,38,31,0,0,7);g.fillStyle='#6ec3ea';g.fill();g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=2;g.beginPath();g.arc(W/2-10,H/2+6,9,3.4,5);g.stroke();em(g,'🦆',W/2+8,H/2-6,20);em(g,'🌿',16,H-18,14)})
};
// stand-ins until the side activities supply their own pictures
HS.dig={wall:'#d8c7a0',roof:'#8a6a3a',win:[.2,.8],sign:'⛏️'};HS.puzzle={wall:'#e6f0ff',roof:'#4f6fd0',win:[.2,.8],sign:'🧩'};
const SPRC={};
function spr(t){if(SPRC[t])return SPRC[t];const d=B[t];return SPRC[t]=ART[t]?ART[t]():mk(d.w,d.h,(HS[t].lift||14)+14,(g,W,H)=>house(g,W,H,HS[t]))}
const THUMB={};function thumb(t){return THUMB[t]||(THUMB[t]=spr(t).c.toDataURL())}
function pattern(g,base,fn){const c=document.createElement('canvas');c.width=c.height=192;const x=c.getContext('2d');x.fillStyle=base;x.fillRect(0,0,192,192);fn(x);return g.createPattern(c,'repeat')}
function grassPat(g){return pattern(g,'#93d267',x=>{for(let i=0;i<150;i++){const px=(i*89)%192,py=(i*137+i*i*3)%192;x.fillStyle=i%3?'rgba(255,255,255,.1)':'rgba(40,110,40,.13)';x.beginPath();x.ellipse(px,py,2.2,4,(i%5)*.3-.6,0,7);x.fill()}
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)if((i+j)%2){x.fillStyle='rgba(255,255,255,.045)';x.fillRect(i*48,j*48,48,48)}})}
function forestPat(g){return pattern(g,'#2f6b3a',x=>{for(let j=0;j<4;j++)for(let i=0;i<4;i++){const px=i*48+24+((i+j)%2?8:-6),py=j*48+24+((i*3+j)%3)*5-5,r=19+((i+j*2)%3)*2;x.fillStyle='rgba(10,40,20,.35)';x.beginPath();x.arc(px+3,py+5,r,0,7);x.fill();x.fillStyle=['#3f8a45','#479650','#37803f'][(i+j*2)%3];x.beginPath();x.arc(px,py,r,0,7);x.fill();x.fillStyle='rgba(255,255,255,.1)';x.beginPath();x.arc(px-5,py-6,r*.5,0,7);x.fill()}})}
