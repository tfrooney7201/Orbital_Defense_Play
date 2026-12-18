import {TAU,rand} from './game.mjs'
export const canvas=document.querySelector('canvas'),x=canvas.getContext('2d')
export const cyan='#4cffff',pink='#ff44dc',white='#ecfaff',dim='#92abc9',gold='#ffdf4a',pad=(v,n=2)=>String(v).padStart(n,'0')
export let glow=1
export function setGlow(g){glow=g}
export function at(a,b,fn,r=0,s=1){x.save();x.translate(a,b);x.rotate(r);x.scale(s,s);fn();x.restore()}
export function text(t,a,b,size=20,color=white,align='center',spacing=2,outline=false){
 x.save();x.font='bold '+size+'px Consolas,monospace';x.textAlign=align;x.textBaseline='middle'
 x.letterSpacing=spacing+'px'
 if(outline){x.strokeStyle='#020208';x.lineWidth=5;x.strokeText(t,a,b)}
 x.fillStyle=color;x.shadowColor=color;x.shadowBlur=5*glow;x.fillText(t,a,b);x.restore()
}
function stroke(c,w=2,blur=6,fill){
 x.strokeStyle=c;x.lineWidth=w;x.shadowColor=c;x.shadowBlur=blur*glow
 if(fill){x.fillStyle=fill;x.fill()}x.stroke();x.shadowBlur=0
}
export function line(pts,c,w=2,blur=5,fill){
 x.beginPath();for(let i=0;i<pts.length;i+=2)x.lineTo(pts[i],pts[i+1])
 if(fill)x.closePath();stroke(c,w,blur,fill)
}
export function ring(a,b,r,c,w=2,blur=6,start=0,end=TAU,fill){
 x.beginPath();x.arc(a,b,r,start,end);stroke(c,w,blur,fill)
}
const stars=Array.from({length:480},()=>[rand(-620,620),rand(-450,450),rand(.3,1.8),rand(0,6)])
export function sky(time){
 x.fillStyle='#020208';x.fillRect(-650,-500,1300,1000)
 const g=x.createRadialGradient(0,0,10,0,0,560)
 g.addColorStop(0,'#0b1842');g.addColorStop(.58,'#090924');g.addColorStop(1,'#020208')
 x.fillStyle=g;x.fillRect(-620,-450,1240,900)
 for(const [a,b,r,t] of stars){
  x.globalAlpha=.57+.35*Math.sin(time+t);x.fillStyle=t>4?'#9daaff':'#d9faff';x.fillRect(a,b,r,r)
  if(r>1.73)line([a-4,b,a+4,b,a,b,a,b-4,a,b+4],'#91cdff',1,7)
 }
 x.globalAlpha=1
}
// Longitudes and latitudes projected onto the visible hemisphere.
const land=[
 [-166,65,-147,72,-120,69,-96,74,-70,63,-84,52,-56,49,-77,39,-81,26,-88,30,-91,19,-79,9,-94,15,-108,22,-124,41,-128,54,-147,60],
 [-81,9,-68,12,-52,4,-35,-6,-44,-24,-56,-37,-66,-55,-74,-50,-71,-20,-81,-6],
 [-54,60,-68,79,-26,83,-18,71],[-17,35,10,37,33,30,44,12,51,11,40,-10,34,-24,19,-35,11,-18,9,3,-9,5,-17,17],
 [-10,36,-7,44,9,54,6,62,25,71,45,65,93,77,150,70,178,65,160,55,129,48,123,30,108,20,105,6,91,24,78,7,67,25,52,27,45,14,33,32,21,39,9,44],
 [112,-22,130,-12,137,-17,145,-11,154,-28,144,-38,128,-32,115,-35],[129,32,144,44,139,33]]
function earth(r,t){
 ring(0,0,r,'#168bff',3,15,0,TAU,'#021341')
 for(let i=-75;i<=75;i+=15){
  let a=i*TAU/360,z=Math.cos(a)*r
  line([-z,r*Math.sin(a),z,r*Math.sin(a)],'#227aff',.85,1)
  x.beginPath();x.ellipse(0,0,Math.abs(r*Math.sin(a)),r,0,i<0?TAU/4:-TAU/4,i<0?3*TAU/4:TAU/4);stroke('#227aff',.9,1)
 }
 for(const p of land){
  x.beginPath();let visible=false
  for(let i=0;i<=p.length;i+=2){
   const u=p[i%p.length]*TAU/360+1.02-t*TAU,v=p[(i+1)%p.length]*TAU/360
   if(Math.cos(u)<0){visible=false;continue}
   const a=r*Math.cos(v)*Math.sin(u),b=-r*Math.sin(v)
   if(visible)x.lineTo(a,b);else x.moveTo(a,b)
   visible=true
  }
  stroke('#39ff88',2,5)
 }
 ring(0,0,r,'#81e9ff',1.4,5)
}
export function world(game,showEarth=true){
 const {c,layers,t}=game
 for(const r of c.orbits){x.setLineDash([2,7]);ring(0,0,r,'#496299',1,0);x.setLineDash([])}
 if(showEarth)earth(c.earth,t/c.day)
 layers.forEach(({r,a,tiles},i)=>{
  const span=TAU/c.panels,d=c.thickness/2
  tiles.forEach((on,j)=>{
   if(!on)return
   const u=a+j*span+.013,v=u+span-.026
   x.beginPath();x.arc(0,0,r+d,u,v);x.arc(0,0,r-d,v,u,true);x.closePath()
   stroke(c.colors[i],1.8,8,c.colors[i]+'39')
   ring(0,0,r+d,c.colors[i],1.25,2,u,v)
  })
 })
}
function booster(){
 line([-4,-5,-16,-5,-19,-6,-19,6,-16,5,-4,5],white,1.5,4,'#212052')
 line([-14,-5,-14,5],gold,2,3)
}
function launchEffects(g){
 const {c,t}=g
 x.save()
 for(const f of g.trail){
  const u=(t-f.t)/c.trailLifetime,heat=1-u
  const color=u<.3?gold:u<.65?'#ff8121':'#ce3223'
  const phase=f.t*171+f.i
  x.globalAlpha=.75*heat
  x.fillStyle=color
  x.beginPath()
  x.arc(f.x,f.y,2.7*heat,0,TAU);x.fill()
  x.fillRect(f.x+7*u*Math.sin(phase),f.y+7*u*Math.cos(phase),1.6,1.6)
 }
 for(const b of g.boosters){
  const age=t-b.t,u=age/c.boosterLifetime,sign=b.i===1?-1:1
  const a=b.a+sign*TAU/c.orbitPeriod*age
  const r=c.orbits[b.i]-32*u*u
  x.globalAlpha=1-u*u
  at(r*Math.cos(a),r*Math.sin(a),booster,a+sign*TAU/4)
 }
 x.restore()
}
export function satellite(a,b,dir,size=1,active=false,launch=false,color=white,age=0){
 at(a,b,()=>{
  if(active)for(let i=0;i<4;i++)ring(0,0,24,gold,2,5,i*TAU/4+.2,i*TAU/4+1.36)
  if(launch){
   const tip=-36-3*Math.sin(age*75)-2*Math.sin(age*43)
   line([-18,-4,tip,0,-18,4],gold,1.5,9,'#ff5919')
   line([-18,-2,tip+7,0,-18,2],white,1,5,white)
   booster()
  }else line([5,0,active?30:12,0],active?gold:color,2)
  line([0,-17,0,17],color)
  for(const s of [-1,1]){
   let y=s*13
   line([-7,y-5,7,y-5,7,y+5,-7,y+5],color,1.4,4,'#16579a')
   line([0,y-5,0,y+5,-7,y,7,y],color,1,1)
  }
  line([-5,-6,4,-6,8,0,4,6,-5,6],color,1.7,6,'#102369')
  ring(1,0,2,cyan)
 },dir,size)
}
export function ship(a,b,size=1,col='#ff304f'){
 at(a,b,()=>{
  line([-22,1,-10,-4,-5,-11,5,-11,10,-4,22,1,12,7,-12,7],col,2,9,'#37091b')
  line([-10,-4,10,-4,22,1,-22,1],col)
  for(let i=-1;i<=1;i++)ring(i*8,4,1,gold,1.5)
  line([-9,8,-12,12,0,8,12,12,9,8],col,1)
 },0,size)
}
export function rock(o,a,b,color){
 at(a,b,()=>{
  let p=o.shape.flatMap(q=>[q.x,q.y])
  line(p,color,1.9,7,'#1b1017')
  line([p[0],p[1],0,-o.r*.24,p[6],p[7],0,-o.r*.24,-o.r*.18,o.r*.41,...p.slice(-4,-2)],color,1.1,3)
 },o.a)
}
export function action(g){
 const {c}=g
 launchEffects(g)
 for(const o of g.objects){
  if(o.dead)continue
  if(o.k==='ships')ship(o.x,o.y,c.shipSize[0]/44,c.enemy)
  else if(o.k==='rocks'){
   for(const a of [o.x,o.x-Math.sign(o.x)*c.width])for(const b of [o.y,o.y-Math.sign(o.y)*c.height])
    if(Math.abs(a)<=g.w+o.r&&Math.abs(b)<=g.h+o.r)rock(o,a,b,g.hunt>10&&Math.sin(g.t*8)>0?white:c.rock)
  }else{
   const col=o.k==='shot'?c.shot:c.bolt
   line([o.x,o.y,o.x-o.v.x*.024,o.y-o.v.y*.024],col,3,10)
   ring(o.x,o.y,o.r,col,2,8,0,TAU,white)
  }
 }
 const gun=g.gun
 for(const o of g.fleet)if(!o.dead){
  satellite(o.x,o.y,o.live?o.dir:o.heading,1,o===gun,!o.live,white,o.age)
  text(o.i+1,o.x+21,o.y-20,13,dim)
 }
 at(g.aim.x,g.aim.y,()=>{
  ring(0,0,11,c.aim,2)
  for(let i=0;i<4;i++){x.rotate(TAU/4);line([6,0,c.cursorSize,0],'#000',5,0);line([6,0,c.cursorSize,0],c.aim)}
 })
}

const glyph={
 O:'M10 0H70L80 10V54L70 64H10L0 54V10ZM20 16V48H60V16Z',
 R:'M0 0H69L80 11V32L68 42L82 64H57L43 44H20V64H0ZM20 15V29H59V15Z',
 B:'M0 0H70L80 10V25L73 32L80 39V54L70 64H0ZM20 14V25H59V14ZM20 39V50H59V39Z',
 I:'M0 0H36V64H0Z',T:'M0 0H80V17H51V64H29V17H0Z',
 A:'M0 64L22 0H61L83 64H61L57 51H26L22 64ZM31 36H52L45 15H38Z',
 L:'M0 0H22V47H80V64H0Z',D:'M0 0H62L80 18V46L62 64H0ZM21 16V48H53L59 42V22L53 16Z',
 E:'M0 0H80V15H21V25H66V39H21V49H80V64H0Z',F:'M0 0H80V16H21V26H67V42H21V64H0Z',
 N:'M0 0H22L59 37V0H80V64H58L21 27V64H0Z',
 S:'M12 0H80V15H22V25H69L80 36V53L69 64H0V49H58V39H11L0 28V11Z'}
const paths=Object.fromEntries(Object.entries(glyph).map(([k,v])=>[k,new Path2D(v)]))
export function logo(){
 for(const [word,y,c] of [['ORBITAL',-389,cyan],['DEFENSE',-299,pink]]){
  at(word==='ORBITAL'?-323:-351,y,()=>{
   x.transform(1,0,-.20,1,0,0)
   const grad=x.createLinearGradient(0,0,0,64)
   for(const [p,col] of [[0,white],[.45,c],[.49,'#0a0f35'],[1,c]])grad.addColorStop(p,col)
   for(const letter of word){
    x.fillStyle=grad;x.strokeStyle=c;x.lineWidth=1.6;x.shadowColor=c;x.shadowBlur=12*glow
    x.fill(paths[letter],'evenodd');x.stroke(paths[letter]);x.translate(letter==='I'?44:88,0)
   }
  },0,1.2)
 }
}
export function hud(g,best){
 const {s,c}=g
 text('SATELLITES',-570,-416,16,dim,'left',3)
 for(let i=0;i<g.stock;i++){
  let o=g.fleet[i]
  satellite(-551+42*i,-381,-1.2,.75,!!o&&g.gun===o,false,!o?'#507a93':o.live?white:gold)
 }
 text('LEVEL  '+pad(s.level),0,-405,23,cyan)
 text(pad(s.score,9),570,-411,32,white,'right')
 text('HI  '+pad(Math.max(s.score,best),9),570,-377,17,pink,'right')
 g.counts().forEach((n,i)=>{
  const a=28-i*299
  text(['INNER','MIDDLE','OUTER'][i]+'   '+pad(n)+'/'+c.panels,a,391,18,c.colors[i],'left')
  for(let j=0;j<c.panels;j++){
   x.fillStyle=j<n?c.colors[i]:'#273147';x.fillRect(a+j*9,410,6,10)
  }
 })
 text(g.manual==null?'AUTO':'MANUAL',570,391,16,g.free?dim:gold,'right')
 for(let j=0;j<c.slots;j++)ring(564-j*22,415,5,cyan,1.5,4,0,TAU,j<g.free?cyan:'#091633')
}
