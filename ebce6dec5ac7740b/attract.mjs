import {Game,TAU,rand} from './game.mjs'

// The showcase has its own physics, event sink and clock. Never invoke the player's result handler.
class Showcase extends Game {
 constructor(c,emit){
  const a=c.attractMode
  super({...c,rocks:[a.asteroidCount,0,a.asteroidCount],ships:[0,0,0],inventory:a.satelliteCount},emit)
  this.continuous=true
  this.s.level=2 // first alien speed and firing interval
  this.launch(a.satelliteCount)
  for(const g of this.fleet){
   g.a=-.64+TAU*g.i/this.fleet.length
   g.age=c.launch;g.live=true;g.immune=a.satelliteInvulnerable
   g.x=Math.cos(g.a)*c.orbits[g.i];g.y=Math.sin(g.a)*c.orbits[g.i]
  }
  for(let i=0;i<a.alienCount;i++)this.addAlien(i,true)
 }
 addAlien(i,initial){
  const c=this.c,sign=i%2?1:-1,[w,h]=c.shipSize
  this.objects.push({k:'ships',lane:i,x:sign*(initial?this.w*.72:this.w+w/2),
   y:sign*(this.h-rand(...c.lanes)),v:{x:-sign*c.shipSpeed[0],y:0},
   r:(w+h)/4,ammo:c.attractMode.alienFire?3:0,delay:2})
 }
 aliens(dt){
  for(let i=0;i<this.c.attractMode.alienCount;i++)
   if(!this.objects.some(o=>o.lane===i))this.addAlien(i,false)
  super.aliens(dt)
 }
}
export class Attract {
 constructor(c,sound=()=>{}){
  this.c=c;this.a=c.attractMode;this.sound=sound;this.reset()
 }
 reset(){
  this.age=null;this.wait=[];this.fx=[];this.acc=0
  this.game=new Showcase(this.c,(k,o)=>{
   if(k==='launch')return
   if(k==='shield'||k==='lost')this.burst(o,o.color||'#fff')
   if(k==='over'){
    this.age=0
    this.burst({x:0,y:0},'#4cffff',7)
   }
   this.sound(k)
  })
 }
 burst(o,color,m=1){
  for(let i=0;i<this.c.particles*m;i++){
   const angle=rand(0,TAU),v=rand(40,m>1?330:140)
   this.fx.push({x:o.x,y:o.y,u:v*Math.cos(angle),v:v*Math.sin(angle),color,life:rand(.3,m>1?2.8:.8)})
  }
 }
 get phase(){return this.age===null?0:this.age*5/this.a.destructionDuration}
 update(dt){
  const {a,game:g,c}=this
  if(!a.enabled)return
  for(const f of this.fx){f.x+=f.u*dt;f.y+=f.v*dt;f.life-=dt}
  this.fx=this.fx.filter(f=>f.life>0)
  if(this.age!==null){
   const old=this.phase
   this.age+=dt
   for(const sat of g.fleet){
    const hit=1+sat.i*.4
    if(old<hit&&this.phase>=hit){this.burst(sat,'#fff');this.sound('lost')}
   }
   if(old<4&&this.phase>=4)this.rebuild=new Showcase(c,()=>{})
   if(this.phase>=5){this.reset();return 'reset'}
   return
  }
  this.wait=this.wait.filter(t=>{
   if(t>g.t)return true
   g.spawnRock(true);return false
  })
  this.acc+=dt*a.speedMultiplier
  while(this.acc>=1/c.hz){
   g.step(1/c.hz);this.acc-=1/c.hz
   if(this.age!==null)return 'destroyed'
  }
  const missing=a.asteroidCount-g.objects.filter(o=>o.k==='rocks').length-this.wait.length
  for(let i=0;i<missing;i++)this.wait.push(g.t+a.speedMultiplier*rand(a.asteroidRespawnMin,a.asteroidRespawnMax))
  if(a.shieldRepairs&&missing>0)for(const l of g.layers){
   const i=l.tiles.indexOf(false)
   if(i>=0)l.tiles[i]=true
  }
 }
}
