(()=>{const t=__t,log=[];const F=[[18,23],[20,23],[18,25],[20,25]];
t.play();
t.tile(18,23);t.act('crop','wheat');for(const f of F)t.tile(f[0],f[1]);log.push('planted '+t.S.stats.planted);
t.skip(21000);for(const f of F)t.tile(f[0],f[1]);log.push('harvested '+t.S.stats.harvested+' wheat '+t.S.inv.wheat);
t.act('cancel');t.act('place','bakery');t.act('ok');const bk=t.S.ents.find(e=>e.type==='bakery');log.push('bakery '+(bk?bk.x+','+bk.y:'none'));
t.tile(bk.x+1,bk.y+1);t.act('make',0);t.act('make',0);t.act('make',0);log.push('queue '+bk.q.length+' wheat '+(t.S.inv.wheat||0));
t.skip(80000);t.act('collect');log.push('bread '+t.S.inv.bread);
t.act('close');
// replant twice more for wheat stock
for(let k=0;k<2;k++){t.tile(18,23);t.act('crop','wheat');for(const f of F)t.tile(f[0],f[1]);t.skip(21000);for(const f of F)t.tile(f[0],f[1]);t.act('cancel')}
log.push('wheat '+t.S.inv.wheat);
t.skip(30000);
// deliver whatever is possible
let del=0;for(let r=0;r<3;r++)t.S.orders.forEach((o,i)=>{if(!o.wait&&Object.keys(o.items).every(k=>(t.S.inv[k]||0)>=o.items[k])){t.act('deliver',i);del++}});log.push('delivered '+del);
t.act('place','cottage');t.act('ok');t.act('place','cottage');t.act('ok');log.push('pop '+t.info().pop);
t.act('place','path');t.tile(24,22);t.tile(25,22);t.act('cancel');
t.act('move');const c=t.S.ents.find(e=>e.type==='cottage');t.tile(c.x,c.y);t.tile(28,27);t.act('ok');log.push('moved cottage to '+c.x+','+c.y);t.act('cancel');
window.__log=log.join(' | ')+' || '+JSON.stringify(t.info())})()
