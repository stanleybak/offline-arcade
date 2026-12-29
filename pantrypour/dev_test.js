// Browser tests for Pantry Pour, run through tests/drive.py against the page's window.__p hook.
// Pass this file's text as the "JS evaluated 1.5 s after load", followed by a call, and read the result at the end:
//   all checks that need no waiting:  start "<this file>"                end "JSON.stringify(T.sync())"
//   200 taps 30 ms apart (8 s run):   start "<this file>;T.taps(30)"     end "JSON.stringify(__tapsResult())"
//   overlapping pours (3 s run):      start "<this file>;T.overlap()"    end "JSON.stringify(__overlapResult())"
//   frame cost (6 s run, ?dpr=2):     start "<this file>;T.perf(14)"     end "JSON.stringify(__perfResult())"
//   layout at the current viewport:   start "<this file>"                end "JSON.stringify([5,9,14].map(T.layout))"
window.T=(()=>{const p=__p,snap=()=>JSON.stringify(p.jars());
  function counts(){const c={};let bad=0;for(const J of p.jars()){if(J.L.length>J.cap||J.H.length!==J.L.length)bad++;for(const v of J.L)c[v]=(c[v]||0)+1}return{c,bad}}
  function conserved(U){const k=counts();return!k.bad&&Object.values(k.c).every(v=>v===U)}
  // levels 1..N generate and are solvable; slowest generation time
  function gen(N){let worst=0,wn=0,fail=[],tot=0;const tw={};for(let n=1;n<=N;n++){const r=p.gen(n);if(!r.lv||!r.lv.sol.length){fail.push(n);continue}tot+=r.ms;if(r.ms>worst){worst=r.ms;wn=n}tw[r.spec.twist||'plain']=(tw[r.spec.twist||'plain']||0)+1}
    return{levels:N,fail,slowestMs:+worst.toFixed(1),slowestLevel:wn,meanMs:+(tot/N).toFixed(2),twists:tw}}
  // the generator's own solution, replayed through the game's move function, wins levels 1..N
  function replay(N){const bad=[];for(let n=1;n<=N;n++){p.start(n);const lv=p.gen(n).lv;let ok=true;for(const m of lv.sol)if(!p.pour(m[0],m[1])){ok=false;break}const s=p.state();if(!ok||!s.won||s.moves!==lv.par)bad.push(n)}return{replayed:N,bad}}
  // random legal moves, then undo back through every earlier state
  function undo(){const bad=[];let checked=0;for(const n of[5,12,21,24,33,43,57,60,75]){p.start(n);const st=[snap()];let seed=n*977;
      for(let i=0;i<40;i++){const mv=[];const J=p.jars();for(let a=0;a<J.length;a++)for(let b=0;b<J.length;b++)if(p.canPour(a,b))mv.push([a,b]);if(!mv.length){dead=true;break}if(p.state().won)break;seed=(seed*1103515245+12345)>>>0;const m=mv[seed%mv.length];p.pour(m[0],m[1]);st.push(snap())}
      for(let i=st.length-2;i>=0;i--){p.undo();p.finish();checked++;if(snap()!==st[i]||p.state().moves!==i){bad.push(n+'@'+i);break}}}
    return{undoStatesChecked:checked,bad}}
  function hints(){const bad=[];let n=0;for(const lv of[3,12,27,33,43,60]){p.start(lv);for(let i=0;i<6;i++){p.save().hints=5;const h=p.hint();if(!h){bad.push(lv+' none');break}n++;if(!p.canPour(h[0],h[1])){bad.push(lv+' illegal');break}p.pour(h[0],h[1])}if(p.save().hints!==4)bad.push(lv+' count')}return{hintsChecked:n,bad}}
  function extra(){p.start(30);p.save().xjars=3;const n0=p.jars().length;const a=p.extra(),b=p.extra(),c=p.extra();const s=p.state();const J=p.jars();
    return{added:[a,b,c],jars:[n0,J.length],left:s.xjars,emptyNew:J[n0].L.length===0&&J[n0+1].L.length===0,solvable:!!p.solve(),won:p.win()}}
  function sync(){return{gen:gen(300),replay:replay(100),undo:undo(),hints:hints(),extra:extra(),drag:dragTest(),stuck:stuck(),daily:daily()}}
  // 200 random taps, 30 ms apart, while pours are animating
  function taps(level){p.start(level);const U=p.jars()[0].cap,init=snap();const r={taps:0,U,pours:0,undos:0,tapsWhileAnimating:0};let seed=4242,last=0,next=-1;const rnd=()=>{seed=(seed*1103515245+12345)>>>0;return seed>>>8};
    const id=setInterval(()=>{const J=p.jars(),n=J.length,s0=p.state();if(s0.anims)r.tapsWhileAnimating++;
      if(r.taps%37===36){p.undo();r.undos++}else if(r.taps%53===52)p.hint();
      else if(next>=0){p.tap(next);next=-1}
      else if(rnd()%10<7&&!s0.won){const sol=p.solve();if(sol&&sol.length){p.tap(sol[0][0]);next=sol[0][1]}else p.tap(rnd()%n)}
      else p.tap(rnd()%n);
      const s1=p.state();if(s1.moves>last)r.pours+=s1.moves-last;last=s1.moves;
      if(!conserved(U))r.broken=(r.broken||0)+1;if(++r.taps>=200){clearInterval(id);r.done=true}},30);
    window.__tapsResult=()=>{const mid=conserved(U);const s=p.state();p.finish();let guard=2000;while(p.state().hist>0&&guard--){p.undo();p.finish()}
      return Object.assign(r,{conservedAtEnd:mid,movesAtEnd:s.moves,won:s.won,undoneToStart:snap()===init})};return 1}
  function layout(k){p.custom(k-2,2,4,k);const s=p.state(),h=p.homes(),W=innerWidth,Hh=innerHeight;let minDx=1e9;for(let i=0;i<h.length;i++)for(let j=i+1;j<h.length;j++)if(h[i][1]===h[j][1])minDx=Math.min(minDx,Math.abs(h[i][0]-h[j][0]));
    return{jars:k,view:W+'x'+Hh,rows:s.rows,jarWidth:Math.round(s.u),tapCell:Math.round(s.cell),minGap:Math.round(minDx),inside:h.every(q=>q[0]-s.u/2>=0&&q[0]+s.u/2<=W&&q[1]<=Hh&&q[1]-s.u*1.7>=50)}}
  // dragging one jar onto another with real pointer events pours it
  function dragTest(){p.start(6);p.finish();const m=p.solve()[0],h=p.homes(),c=document.getElementById('c'),u=p.state().u;const ev=(t,x,y)=>c.dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,pointerId:7,bubbles:true,isPrimary:true}));
    const a=h[m[0]],b=h[m[1]];ev('pointerdown',a[0],a[1]-u*.7);for(let i=1;i<=8;i++)ev('pointermove',a[0]+(b[0]-a[0])*i/8,a[1]-u*.7+(b[1]-a[1])*i/8);ev('pointerup',b[0],b[1]-u*.7);
    const s1=p.state().moves;p.finish();
    // and a plain tap-tap through pointer events
    const m2=p.solve()[0],a2=h[m2[0]],b2=h[m2[1]];ev('pointerdown',a2[0],a2[1]-u*.7);ev('pointerup',a2[0],a2[1]-u*.7);const selAfterTap=p.state().sel;ev('pointerdown',b2[0],b2[1]-u*.7);ev('pointerup',b2[0],b2[1]-u*.7);
    const s2=p.state().moves;p.finish();
    // tapping the same jar twice puts it down; an invalid target does not move anything
    const m3=p.solve()[0],a3=h[m3[0]];ev('pointerdown',a3[0],a3[1]-u*.7);ev('pointerup',a3[0],a3[1]-u*.7);const selOn=p.state().sel;ev('pointerdown',a3[0],a3[1]-u*.7);ev('pointerup',a3[0],a3[1]-u*.7);
    return{dragPoured:s1===1,tapSelected:selAfterTap===m2[0],tapPoured:s2===2,pickedUp:selOn===m3[0],putDown:p.state().sel===-1,conserved:conserved(4)}}
  // plays useful moves at random until none is left: the dead end must be noticed
  function stuck(){let found=0,tried=0;for(let n=8;n<60&&found<5;n++){p.start(n);tried++;let seed=n*31337,dead=false;for(let i=0;i<300;i++){const J=p.jars(),mv=p.movesOf(J.map(j=>j.L.map(v=>'abcdefghijkl'[v]).join('')),J.map(j=>j.cap),J[0].cap,false);
        if(!mv.length){dead=true;break}if(p.state().won)break;seed=(seed*1103515245+12345)>>>0;const m=mv[(seed>>>8)%mv.length];p.pour(m[0],m[1])}
      const s=p.state();if(dead&&!s.won){if(!s.stuck||!document.getElementById('stuck').classList.contains('show'))return{bad:n};found++;const before=s.hist;p.undo();p.finish();if(p.state().stuck||p.state().hist!==before-1)return{badUndo:n}}}
    return{deadEndsFound:found,levelsTried:tried,allNoticed:true}}
  function daily(){const S=p.save();p.daily(20261228);const w1=p.win();const a=Object.assign({},S.daily);p.daily(20261229);p.win();const b=Object.assign({},S.daily);p.daily(20261229);p.win();const c=Object.assign({},S.daily);p.daily(20270102);p.win();const d=Object.assign({},S.daily);
    const j1=JSON.stringify(p.genLevel(p.dailySpec(20261228)).jars),j2=JSON.stringify(p.genLevel(p.dailySpec(20261228)).jars),j3=JSON.stringify(p.genLevel(p.dailySpec(20261229)).jars);
    return{won:w1,streaks:[a.streak,b.streak,c.streak,d.streak],best:d.best,sameDaySameLevel:j1===j2,nextDayDiffers:j1!==j3}}
  // two pours on four different jars, tapped 30 ms apart, run at the same time; then a tap pair on a jar that is still busy is queued
  function overlap(){p.start(30);p.finish();const J=p.jars(),n=J.length,mv=[];for(let a=0;a<n;a++)for(let b=0;b<n;b++)if(p.canPour(a,b))mv.push([a,b]);
    let pair=null;for(const x of mv){for(const y of mv)if(new Set([x[0],x[1],y[0],y[1]]).size===4){pair=[x,y];break}if(pair)break}
    if(!pair)return{skipped:true};const seq=[pair[0][0],pair[0][1],pair[1][0],pair[1][1]],r={};
    seq.forEach((j,i)=>setTimeout(()=>{p.tap(j);if(i===3){r.animsTogether=p.state().anims;r.movesAfterFourTaps=p.state().moves;
      // now pour back out of a jar that is still receiving: must wait in the queue, not corrupt anything
      const back=pair[0][1];let dst=-1;for(let b=0;b<n;b++)if(b!==back&&p.jars()[b].L.length===0)dst=b;r.queuedTarget=dst;p.tap(back);if(dst>=0)p.tap(dst);r.queued=p.state().queue}},i*30));
    window.__overlapResult=()=>Object.assign(r,{conserved:conserved(4),animsLeft:p.state().anims,queueLeft:p.state().queue,moves:p.state().moves});return 1}
  // frame cost while pours are running (open the page with ?dpr=2 to force device pixel ratio 2)
  function perf(k){p.custom(k-2,2,4,9);p.perf.on=1;let n=0;setInterval(()=>{const sol=p.solve();if(sol&&sol.length&&!p.state().won){p.pour(sol[0][0],sol[0][1],true);n++}},450);
    window.__perfResult=()=>{const f=p.perf,c=document.getElementById('c');return{jars:k,pours:n,framesDrawn:f.n,meanDrawMs:+(f.sum/f.n).toFixed(2),maxDrawMs:+f.max.toFixed(1),meanFrameGapMs:+(f.gapSum/f.gaps).toFixed(1),maxFrameGapMs:+f.gapMax.toFixed(1),canvas:c.width+'x'+c.height}};return 1}
  return{overlap,dragTest,stuck,daily,perf,gen,replay,undo,hints,extra,sync,taps,layout,snap,conserved}})();
