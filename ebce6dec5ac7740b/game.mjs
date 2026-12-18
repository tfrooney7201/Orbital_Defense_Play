export const TAU=2*Math.PI,rand=(a,b)=>a+Math.random()*(b-a)
const pick=a=>a[Math.floor(rand(0,a.length))],scale=([a,b,c],n)=>(b<0?Math.max:Math.min)(a+n*b,c)
const polar=(a,r)=>({x:r*Math.cos(a),y:r*Math.sin(a)}),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const clamp=(x,m)=>Math.max(-m,Math.min(m,x)),wrap=(x,m)=>x-Math.round(x/(2*m))*2*m
function hit(x,y,u,v,r){
 const d=x*x+y*y-r*r,b=x*u+y*v,s=u*u+v*v
 return d<=0?0:b>=0||b*b<s*d?Infinity:(-b-Math.sqrt(b*b-s*d))/s
}
// Cubic Hermite interpolation in polar coordinates. Return position and
// derivative so the nose follows the trajectory even during the pitch.
function hermite(start,end,v0,v1,duration,u){
 const delta=end-start,b=v0*duration
 const q=3*delta-2*b-v1*duration,h=b+v1*duration-2*delta
 return [start+u*(b+u*(q+u*h)),(b+u*(2*q+3*u*h))/duration]
}
function advanceSatellite(g,c,dt){
 const sign=g.i===1?-1:1,omega=sign*TAU/c.orbitPeriod,R=c.orbits[g.i]
 const initial=c.earth+19,straight=c.verticalAscent
 const speed=.6*(R-initial)/c.launch
 g.age+=dt
 if(g.live){
  g.a+=omega*dt
  return polar(g.a,R)
 }
 if(g.age<straight)return polar(g.start,initial+speed*g.age)
 const duration=c.launch-straight,u=Math.min(1,(g.age-straight)/duration)
 const [radius,dr]=hermite(initial+speed*straight,R,speed,0,duration,u)
 const end=g.start+sign*c.insertionAngles[g.i]*TAU/360
 const [angle,da]=hermite(g.start,end,0,omega,duration,u)
 g.a=angle+omega*Math.max(0,g.age-c.launch)
 g.heading=g.a+Math.atan2(radius*da,dr)
 return polar(g.a,radius)
}
export class Game{
 constructor(c,emit=()=>{}){
  this.c=c;this.emit=emit;this.w=c.width/2;this.h=c.height/2;this.t=0
  this.layers=c.rings.map((r,i)=>({r,a:0,speed:TAU/c.periods[i],tiles:Array(c.panels).fill(true)}))
  this.aim={x:350,y:-110};this.fleet=[];this.objects=[];this.stock=c.inventory;this.next=c.firstExtra;this.levels=[]
  this.s={score:0,level:1,duration:0,completed:0,rocks:0,ships:0,intercepts:0,escaped:0,fired:0,hits:0,launched:0,lost:0,earned:0,launchLosses:0,friendly:0,damage:0,blockedRocks:0,blockedBolts:0,repairs:0,bonus:0}
  this.trail=[];this.boosters=[]
  this.begin()
 }
 begin(){
  const {c,s}=this
  this.before={...s};this.mode='play';this.pending=scale(c.ships,s.level-1);this.spawn=c.spawnDelay;this.clear=false;this.hunt=0
  for(let i=0;i<scale(c.rocks,s.level-1);i++){
   this.spawnRock()
  }
 }
 spawnRock(edge=false){
   const c=this.c,r=pick(c.rockSizes),n=Math.floor(rand(7,13))
   let a=rand(0,TAU),p
   if(edge){
    const side=pick([-1,1]),vertical=Math.random()<.5
    p=vertical?{x:side*this.w,y:rand(-this.h,this.h)}:{x:rand(-this.w,this.w),y:side*this.h}
    a=Math.atan2(-p.y,-p.x)+rand(-.30,.30)
   }else for(let j=0;j<2000;j++){
    p={x:rand(-this.w+r,this.w-r),y:rand(-this.h+r,this.h-r)}
    if(Math.hypot(p.x,p.y)>c.safeZone&&this.objects.every(o=>dist(o,p)>o.r+r+4)&&this.fleet.every(o=>dist(o,p)>130))break
   }
   this.objects.push({...p,k:'rocks',r,a,v:polar(a,c.rockSpeed),spin:rand(...c.spin)*pick([-1,1])*TAU/360,shape:Array.from({length:n},(_,j)=>polar(TAU*j/n,r*rand(.75,1.12)))})
 }
 get east(){return (this.s.launched%2===0)===this.c.eastFirst}
 get reserve(){return this.stock-this.fleet.length}
 get free(){return this.c.slots-this.objects.filter(o=>o.k==='shot').length}
 get ready(){return this.fleet.filter(o=>o.live&&!o.dead)}
 get gun(){return this.ready.find(o=>o.i===this.manual)??this.ready.sort((a,b)=>dist(a,this.aim)-dist(b,this.aim))[0]}
 cycle(){let a=this.ready;if(a.length)this.manual=a[(a.indexOf(this.gun)+1)%a.length].i}
 launch(n){
  if(this.mode!=='play'||this.clear)return
  const {c}=this
  for(let i=0;i<3&&n&&this.reserve;i++){
   if(this.fleet.some(o=>o.i===i))continue
   const a=this.east?0:Math.PI
   this.fleet.push({k:'sat',i,start:a,a,heading:a,age:0,r:14,...polar(a,c.earth+19),dir:a})
   this.s.launched++;n--;this.emit('launch')
  }
 }
 point(g){if(dist(g,this.aim)>3)g.dir=Math.atan2(this.aim.y-g.y,this.aim.x-g.x)}
 fire(){
  if(this.mode!=='play'||this.clear)return
  const g=this.gun
  if(!g){if(!this.fleet.length)this.launch(1);return}
  if(!this.free)return this.emit('empty')
  this.point(g);this.objects.push({k:'shot',x:g.x,y:g.y,r:this.c.shotRadius,v:polar(g.dir,this.c.shotSpeed)})
  this.s.fired++;this.emit('fire')
 }
 award(v){
  this.s.score+=v
  while(this.s.score>=this.next){
   this.next+=this.c.extraStep
   if(this.stock<this.c.capacity){this.stock++;this.s.earned++;this.emit('extra')}
  }
 }
 counts(){return this.layers.map(l=>l.tiles.filter(Boolean).length)}
 finish(){
  this.mode='break';this.elapsed=0;this.repaired=false;this.left=this.counts()
  this.prize=this.left.reduce((v,n,i)=>v+n*this.c.bonus[i],0)
  this.s.completed++;this.s.bonus+=this.prize;this.award(this.prize);this.emit('complete')
 }
 record(){
  const result={remaining:this.counts()}
  for(const [k,v] of Object.entries(this.before))result[k]=this.s[k]-v
  result.level=this.s.level;this.levels.push(result)
 }
 nextLevel(){if(this.mode==='break'&&this.repaired){this.record();this.s.level++;this.begin()}}
 end(reason){
  if(this.mode!=='play')return
  this.mode='over';this.s.reason=reason;this.s.accuracy=this.s.fired?100*this.s.hits/this.s.fired:0
  this.record();this.emit('over',reason)
 }
 aliens(dt){
  const {s,c,objects}=this,n=s.level-2,ships=objects.filter(o=>o.k==='ships')
  if(this.pending&&(this.spawn-=dt)<=0&&ships.length<Math.min(4,1+Math.floor(n/4))){
   const side=pick([1,-1]),[w,h]=c.shipSize
   objects.push({k:'ships',x:side*(this.w+w/2),y:pick([-1,1])*(this.h-rand(...c.lanes)),v:{x:-side*scale(c.shipSpeed,n),y:0},r:(w+h)/4,ammo:Math.min(6,3+Math.floor(n/5)),delay:1.15})
   this.pending--;this.spawn=c.spawnDelay
  }
  for(const o of ships)if(o.ammo&&(o.delay-=dt)<=0){
   const p=polar(rand(0,TAU),Math.sqrt(Math.random())*c.targetRadius)
   objects.push({k:'bolt',x:o.x,y:o.y,r:c.alienRadius,v:polar(Math.atan2(p.y-o.y,p.x-o.x),scale(c.alienSpeed,n))})
   o.ammo--;o.delay=scale(c.interval,n);this.emit('alien')
  }
 }
 step(dt,dx=0,dy=0){
  const {c,s}=this
  if(this.mode==='break'){
   this.elapsed+=dt
   if(!this.repaired&&this.elapsed>=c.repairTime){
    this.repaired=true
    for(const l of this.layers)for(let j=0;j<c.repair;j++){
     const idx=pick(l.tiles.flatMap((on,i)=>on?[]:[i]))
     if(idx===undefined)break
     l.tiles[idx]=true;s.repairs++;this.emit('repair',polar(l.a+(idx+.5)*TAU/c.panels,l.r))
    }
   }
   if(this.elapsed>=c.breakTime)this.nextLevel()
   return
  }
  if(this.mode!=='play')return
  this.t+=dt;s.duration=Math.round(this.t*1000)
  const move=c.cursorSpeed*dt/(Math.hypot(dx,dy)||1)
  this.aim.x=clamp(this.aim.x+dx*move,this.w);this.aim.y=clamp(this.aim.y+dy*move,this.h)
  this.aliens(dt)
  if(this.trail.length)this.trail=this.trail.filter(f=>this.t-f.t<c.trailLifetime)
  if(this.boosters.length)this.boosters=this.boosters.filter(f=>this.t-f.t<c.boosterLifetime)
  for(const g of this.fleet){
   const p=advanceSatellite(g,c,dt)
   g.dx=p.x-g.x;g.dy=p.y-g.y
  }
  for(const o of this.objects){o.dx=o.v.x*dt;o.dy=o.v.y*dt;if(o.spin)o.a+=o.spin*dt}
  this.collide(dt)
  if(this.mode==='over')return
  for(const l of this.layers)l.a+=l.speed*dt
  this.fleet=this.fleet.filter(g=>!g.dead)
  for(const g of this.fleet){
   g.x+=g.dx;g.y+=g.dy
   if(!g.live){
    const tail=polar(g.heading,-19)
    if(c.exhaustTrail)this.trail.push({x:g.x+tail.x,y:g.y+tail.y,t:this.t,i:g.i})
    if(g.age+1e-8>=c.launch){
     if(c.boosterSeparation)this.boosters.push({a:g.a,i:g.i,t:this.t})
     g.live=true;g.dir=g.a;this.emit('online',g.i)
    }
   }
   if(g.live)this.point(g)
  }
  this.objects=this.objects.filter(o=>{
   if(o.dead)return false
   o.x+=o.dx;o.y+=o.dy
   if(o.k==='rocks'){o.x=wrap(o.x,this.w);o.y=wrap(o.y,this.h);return true}
   if(o.k==='ships'){
    if(o.x*Math.sign(o.v.x)>this.w+c.shipSize[0]/2){s.escaped++;return false}
    return true
   }
   return Math.abs(o.x)<=this.w+o.r&&Math.abs(o.y)<=this.h+o.r
  })
  if(this.continuous)return
  const threats=this.objects.filter(o=>o.k!=='shot')
  if(!this.pending&&threats.length===1&&threats[0].k==='rocks')this.hunt+=dt
  this.clear=!this.pending&&!threats.length
  if(this.clear&&!this.objects.length)this.finish()
 }

 collide(dt){
  const {c,objects}=this,events=[],span=TAU/c.panels
  const add=(t,a,b,l,i)=>{if(t<=1)events.push({t,a,b,l,i})}
  const pair=(a,b)=>{
   let x=a.x-b.x,y=a.y-b.y
   if(b.k==='rocks'){x=wrap(x,this.w);y=wrap(y,this.h)}
   add(hit(x,y,a.dx-b.dx,a.dy-b.dy,a.r+b.r),a,b)
  }
  for(const a of objects){
   if(a.k==='ships')continue
   if(a.k==='shot'){
    for(const b of objects)if(b.k!=='shot')pair(a,b)
   }else for(const g of this.fleet)if(!g.immune)pair(g,a)
   const {x,y,dx,dy,r}=a,d=Math.hypot(x,y),travel=Math.hypot(dx,dy)
   add(hit(x,y,dx,dy,c.earth+r),a,null)
   for(const l of this.layers){
    const margin=r+c.thickness/2
    if(Math.abs(d-l.r)>margin+travel)continue
    // Sweep the annulus and both moving ends of each arc.
    let t=0
    if(d>l.r+margin)t=hit(x,y,dx,dy,l.r+margin)
    else if(d<l.r-margin)t=1-hit(x+dx,y+dy,-dx,-dy,l.r-margin)
    if(t>=0&&t<=1){
     const angle=Math.atan2(y+t*dy,x+t*dx)-l.a-l.speed*dt*t
     add(t,a,null,l,Math.floor(((angle%TAU+TAU)%TAU)/span))
    }
    for(let i=0;i<c.panels;i++){
     const angle=l.a+i*span,p=polar(angle,l.r)
     if(Math.abs(x-p.x)>margin+travel+1||Math.abs(y-p.y)>margin+travel+1)continue
     const q=polar(angle+l.speed*dt,l.r)
     const h=hit(x-p.x,y-p.y,dx+p.x-q.x,dy+p.y-q.y,margin)
     add(h,a,null,l,i);add(h,a,null,l,(i+c.panels-1)%c.panels)
    }
   }
  }
  for(const {t,a,b,l,i} of events.sort((a,b)=>a.t-b.t)){
   if(a.dead||b?.dead||(l&&!l.tiles[i]))continue
   a.dead=true
   const p={x:a.x+a.dx*t,y:a.y+a.dy*t},s=this.s
   if(l){
    l.tiles[i]=false
    if(a.k==='shot')s.friendly++
    else {s.damage++;s[a.k==='rocks'?'blockedRocks':'blockedBolts']++}
    this.emit(a.k==='shot'?'warning':'shield',{...p,color:c.colors[this.layers.indexOf(l)]})
   }else if(!b)return this.end(a.k==='shot'?'FRIENDLY FIRE':a.k==='rocks'?'ASTEROID IMPACT':'ALIEN STRIKE')
   else if(a.k==='sat'){
    b.dead=true;s.lost++;if(!a.live)s.launchLosses++
    if(a.i===this.manual)this.manual=null
    this.emit('lost',p)
    if(!--this.stock)return this.end('SPACE FORCE ELIMINATED')
   }else{
    b.dead=true
    const k=b.k==='bolt'?'intercepts':b.k
    s.hits++;s[k]++;this.award(c.points[k]);this.emit(k,{...p,points:c.points[k]})
   }
  }
 }
}

