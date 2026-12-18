import {Attract} from './attract.mjs'
import {Game,TAU,rand} from './game.mjs'
import {x,canvas,at,line,ring,text,cyan,pink,gold,white,dim,sky,logo,world,action,hud,satellite,ship,rock,setGlow,pad} from './art.mjs'
import {loadState,saveGame,saveSettings,temporary,version} from './storage.mjs'
const state=await loadState(),c=state.config
let scores=state.scores
const keys={left:['ArrowLeft','KeyA'],right:['ArrowRight','KeyD'],up:['ArrowUp','KeyW'],down:['ArrowDown','KeyS'],fire:['Space','Enter'],one:['Digit1'],two:['Digit2'],three:['Digit3'],cycle:['Tab','KeyQ'],auto:['KeyE'],pause:['Escape','KeyP'],mute:['KeyM'],full:['KeyF']}
const buttons={fire:0,one:1,two:2,three:3,cycle:4,auto:5,pause:9,up:12,down:13,left:14,right:15}
const p={demoSound:c.attractMode.soundEnabled,volume:c.volume,effects:1,voice:true,glow:1,shake:true,auto:true,count:1,keys,buttons,...state.prefs}
const save=()=>saveSettings(p).catch(()=>notice('SETTINGS NOT SAVED'))
canvas.width=c.width;canvas.height=c.height;x.translate(c.width/2,c.height/2)
let screen='title',index=0,returnTo='title',time=0,entered=0,game=new Game(c),sound,voiceTime=-10
let items=[],held={},padHeld={},padId=null,waiting,flash=0,noticeText='',until=0,fx=[],initials='AAA',cursor=0,qualifies=false,saving=false,typed=false
const best=()=>scores[0]?.score||0
const tones={fire:[1200,140,.12],empty:[90,75,.1],alien:[490,70,.33],rocks:[160,30,.2],ships:[410,20,.48],intercepts:[1900,620,.12],shield:[780,80,.21],warning:[180,540,.28],lost:[380,32,.7],launch:[90,800,1.4],online:[520,1040,.24],extra:[440,1760,.5],repair:[900,1400,.25],complete:[300,1200,.8],over:[180,24,2.5],move:[600,750,.06]}
function audio(){
 if(!sound)sound=new AudioContext()
 if(sound.state==='suspended')sound.resume()
}
function beep(k){
 if(!sound||p.mute||!p.volume)return
 const [a,b,d]=tones[k]||tones.move,t=sound.currentTime,o=sound.createOscillator(),v=sound.createGain()
 o.type=['rocks','ships','lost','over','launch'].includes(k)?'sawtooth':'triangle'
 o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+d)
 v.gain.setValueAtTime(.24*p.volume*p.effects,t);v.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(v).connect(sound.destination);o.start();o.stop(t+d)
}
let autoScores=false
function go(name,i=0){autoScores=false;screen=name;index=i;entered=time;items=[];waiting=null}
function notice(t){noticeText=t;until=time+1.5}
function event(k,o){
 beep(k)
 if(k==='online'){
  notice('SATELLITE '+(o+1)+'  /  WEAPON ONLINE')
  if(p.voice&&!p.mute&&p.volume&&window.speechSynthesis&&time-voiceTime>1){
   voiceTime=time
   const v=new SpeechSynthesisUtterance('Weapon operational');v.volume=p.volume;speechSynthesis.speak(v)
  }
 }
 if(k==='extra')notice('EXTRA SATELLITE')
 if(k==='warning')notice('FRIENDLY FIRE')
 if(k==='over'){
  go('death')
  if(o==='SPACE FORCE ELIMINATED'||o==='MISSION ENDED')return
  o={x:0,y:0,color:cyan}
 }
 if(o?.x==null)return
 const color=o.color||({rocks:c.rock,ships:c.enemy,intercepts:gold}[k]||white)
 if(k!=='repair')flash=k==='over'?1:.16
 for(let i=0;i<c.particles*(k==='over'?7:1);i++){
  const a=rand(0,TAU),s=rand(25,k==='over'?390:145)
  fx.push({x:o.x,y:o.y,u:Math.cos(a)*s,v:Math.sin(a)*s,color,life:k==='over'?rand(1,3):rand(.2,.6)})
 }
 if(o.points)fx.push({x:o.x,y:o.y,u:0,v:-45,life:.85,color,points:o.points})
}
function start(){
 game=new Game(c,event);fx=[];until=0;go('game');game.launch(p.count);save()
}
function results(){
 const s=game.s,last=scores[9]
 qualifies=s.reason!=='MISSION ENDED'&&(!last||s.score>last.score||s.score===last.score&&(s.level>last.level||s.level===last.level&&s.duration<last.duration))
 initials='AAA';cursor=0;typed=false;go('results')
 if(qualifies)beep('extra');else persist()
}
async function persist(){
 if(saving)return
 saving=true
 try{
  scores=await saveGame({stats:game.s,levels:game.levels,initials:qualifies?initials:'---'})
  if(qualifies)go('scores')
 }catch{notice('SAVE FAILED  /  PRESS FIRE TO RETRY')}
 finally{saving=false}
}
const main=['START GAME','HIGH SCORES','INSTRUCTIONS','SETTINGS'],pause=['RESUME','SETTINGS','END GAME']
const settings=['volume','effects','voice','glow','shake','auto','demoSound','controls','back']
function adjust(d){
 const k=settings[index]
 if(['volume','effects','glow'].includes(k))p[k]=Math.max(0,Math.min(1,Math.round((p[k]+.1*d)*10)/10))
 else if(index<7)p[k]=!p[k]
 save()
}
function back(){
 if(screen==='controls')go('settings',7)
 else if(screen==='settings')go(returnTo)
 else if(screen==='pause')go('game')
 else go('title')
}
function press(k){
 if(screen==='title')entered=time
 if(autoScores){go('title');return}
 if(waiting){
  if(k==='pause')waiting=null
  return
 }
 if(k==='mute'){p.mute=!p.mute;notice(p.mute?'AUDIO OFF':'AUDIO ON');save();return}
 if(k==='full'){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{});return}
 if(screen==='game'){
  if(game.mode==='break'){if(k==='fire')game.nextLevel();return}
  if(k==='pause'){go('pause');return}
  if(k==='fire')game.fire()
  if(k==='cycle')game.cycle()
  if(k==='auto')game.manual=null
  if(['one','two','three'].includes(k))game.launch(['one','two','three'].indexOf(k)+1)
  return
 }
 if(screen==='death'||saving)return
 const d=k==='left'||k==='up'?-1:1,hor=k==='left'||k==='right',vert=k==='up'||k==='down'
 if(screen==='results'){
  if(k==='fire'){if(qualifies)persist();else go('scores')}
  if(qualifies&&hor)cursor=(cursor+d+3)%3
  if(qualifies&&vert)initials=initials.slice(0,cursor)+String.fromCharCode(65+(initials.charCodeAt(cursor)-65-d+26)%26)+initials.slice(cursor+1)
  return
 }
 if(k==='pause'){back();return}
 if(screen==='deploy'){
  if(hor||vert)p.count=(p.count-1+d+3)%3+1
  if(k==='fire')start()
  if(['one','two','three'].includes(k)){p.count=['one','two','three'].indexOf(k)+1;start()}
  return
 }
 if(vert&&items.length){index=(index+d+items.length)%items.length;beep('move')}
 if(screen==='settings'&&hor)adjust(d)
 if(k!=='fire')return
 beep('move')
 if(screen==='title'){returnTo='title';go(['deploy','scores','help','settings'][index])}
 else if(screen==='pause'){
  returnTo='pause'
  if(index===2)game.end('MISSION ENDED')
  else go(index?'settings':'game')
 }else if(screen==='settings'){
  if(index===8)back();else if(index===7)go('controls');else adjust(1)
 }else if(screen==='controls'){
  if(index===items.length-1)back()
  else if(index===items.length-2){p.keys=keys;p.buttons=buttons;save()}
  else waiting=Object.keys(keys)[index]
 }else back()
}
function bind(code,button){
 const k=waiting
 if(code==='Escape'){waiting=null;return}
 if(code){
  const next=structuredClone(p.keys)
  for(const a in next)if(a!==k&&next[a].includes(code)){
   next[a]=next[a].filter(v=>v!==code)
   if(!next[a].length)next[a]=[next[k][0]]
  }
  next[k]=[code];p.keys=next
 }else{
  const next={...p.buttons}
  for(const a in next)if(next[a]===button)next[a]=next[k]
  next[k]=button;p.buttons=next
 }
 waiting=null;save()
}
window.onkeydown=e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return
 if(e.repeat){if(['Tab','Space','ArrowDown','ArrowUp'].includes(e.code))e.preventDefault();return}
 audio()
 if(waiting){e.preventDefault();bind(e.code);return}
 if(screen==='results'&&qualifies&&/^[a-z]$/i.test(e.key)){
  initials=initials.slice(0,cursor)+e.key.toUpperCase()+initials.slice(cursor+1);cursor=(cursor+1)%3;return
 }
 const k=Object.keys(p.keys).find(a=>p.keys[a].includes(e.code))
 if(k){e.preventDefault();held[e.code]=true;press(k)}
}
window.onkeyup=e=>delete held[e.code]
function loseFocus(){held={};if(screen==='game'&&game.mode==='play')go('pause')}
window.onblur=loseFocus
document.onvisibilitychange=()=>{if(document.hidden)loseFocus()}
let lastButtons=[]
function poll(){
 const list=Array.from(navigator.getGamepads?.()||[]),g=list[padId]||list.find(Boolean)
 if(!g){if(padId!=null)loseFocus();padId=null;padHeld={};lastButtons=[];return}
 const b=g.buttons.map(v=>v.pressed),newButton=b.findIndex((v,i)=>v&&!lastButtons[i]);lastButtons=b
 const next={left:g.axes[0]<-.38,right:g.axes[0]>.38,up:g.axes[1]<-.38,down:g.axes[1]>.38}
 for(const [k,i] of Object.entries(p.buttons))if(b[i])next[k]=true
 if(waiting&&newButton>=0)bind(null,newButton)
 else for(const k in next)if(next[k]&&!padHeld[k]){padId=g.index;audio();press(k)}
 padHeld=next
}
const down=k=>padHeld[k]||p.keys[k].some(code=>held[code])
let zones=[]
function pointer(e){
 const r=canvas.getBoundingClientRect(),a=(e.clientX-r.left)/r.width*c.width-c.width/2,b=(e.clientY-r.top)/r.height*c.height-c.height/2
 return zones.find(z=>Math.abs(b-z.y)<z.h&&Math.abs(a)<z.w)
}
canvas.onpointermove=e=>{if(screen==='title')entered=time;const z=pointer(e);canvas.style.cursor=z?'pointer':screen==='game'?'none':'default';if(z?.i!=null)index=z.i}
canvas.onpointerdown=e=>{audio();const z=pointer(e);if(z){if(z.i!=null)index=z.i;press(z.k||'fire')}}
function menu(rows,y,gap=49,w=188){
 items=rows
 rows.forEach((label,i)=>{
  const b=y+i*gap,on=i===index,h=gap*.42
  if(on){
   line([-w+11,b-h,w,b-h,w-11,b+h,-w,b+h],cyan,1.5,7,'#092a43')
   for(const side of [-1,1])line([side*(w+25),b-7,side*(w+16),b,side*(w+25),b+7],cyan,2)
  }
  text(label,0,b+1,gap<40?16:21,on?white:dim,'center',gap<40?1:3,screen==='title')
  zones.push({i,y:b,w:w+30,h:gap/2})
 })
}
function prompt(t,y=341){
 text(t,0,y,18,cyan)
 zones.push({y,h:25,w:350})
}
function panel(title,sub=''){
 line([-382,-357,-360,-379,382,-379,382,357,360,379,-382,379], '#355481',1.5,9,screen==='scores'?'#04091acd':'#04091af5')
 line([-354,-297,354,-297], '#294065',1,0)
 text(title,0,-333,32,cyan,'center',5)
 if(sub)text(sub,0,-260,18,pink)
}
const labels=['INNER','MIDDLE','OUTER']
function table(rows,y,gap=38){
 rows.forEach(([k,v],i)=>{text(k,-305,y+i*gap,18,dim,'left',1);text(v,305,y+i*gap,19,white,'right',1)})
}
const demo=new Attract(c,k=>{if(p.demoSound)beep(k)})
function backdrop(){
 const g=demo.game,t=demo.phase
 if(demo.age===null){
  world(g)
  for(const o of g.objects){
   if(o.k==='ships')ship(o.x,o.y,c.shipSize[0]/44,c.enemy)
   else if(o.k==='rocks'){
    const xs=[o.x],ys=[o.y]
    if(Math.abs(o.x)+o.r>g.w)xs.push(o.x-Math.sign(o.x)*c.width)
    if(Math.abs(o.y)+o.r>g.h)ys.push(o.y-Math.sign(o.y)*c.height)
    for(const a of xs)for(const b of ys)rock(o,a,b,c.rock)
   }else ring(o.x,o.y,o.r,c.bolt)
  }
 }else{
  if(t<1.5)at(0,0,()=>world(g,false),0,Math.min(1,1.5-t))
  if(t<.3)ring(0,0,c.earth,white,4,32,0,TAU,white)
  if(t<3){
   x.globalAlpha=1-t/3;ring(0,0,1+t*210,cyan,3,15);x.globalAlpha=1
  }
  if(t>4)at(0,0,()=>world(demo.rebuild),0,t-4)
 }
 for(const sat of g.fleet)if(t<1+sat.i*.4)satellite(sat.x,sat.y,sat.a,1.2)
 for(const f of demo.fx){
  x.globalAlpha=Math.min(1,f.life*3)
  line([f.x,f.y,f.x+f.u*.05,f.y+f.v*.05],f.color,1.7,4)
 }
 x.globalAlpha=1
 // Keep passing rocks and orbiting craft readable behind the menu.
 if(screen==='title'){
  const shade=x.createLinearGradient(0,-450,0,450)
  for(const [u,v] of [[0,.68],[.22,.58],[.28,0],[.68,0],[.73,.6],[1,.69]])shade.addColorStop(u,'rgba(2,2,8,'+v+')')
  x.fillStyle=shade;x.fillRect(-600,-450,1200,900)
 }
}
function title(){
 logo()
 text('✦   HIGH SCORE   '+pad(best(),9)+'   ✦',0,-424,16,gold)
 menu(main,205,48,181)
 text('↑ ↓  NAVIGATE      SPACE  SELECT      F  FULLSCREEN',0,413,15,dim)
 text('V'+version,570,413,15,dim,'right')
}
function overlay(){
 if(screen==='scores'){
  panel('HIGH SCORES','RANK       PILOT       SCORE        LEVEL')
  for(let i=0;i<10;i++){
   const s=scores[i],y=-204+i*49,col=i?white:gold
   ;[pad(i+1),s?.initials||'---',s?pad(s.score,9):'---------',s?pad(s.level):'--'].forEach((v,j)=>text(v,[-239,-95,77,247][j],y,21,col))
  }
  prompt('FIRE  /  MAIN MENU')
 }else if(screen==='deploy'){
  panel('DEPLOY FLEET','LEVEL 01   /   '+c.inventory+' SATELLITES AVAILABLE')
  for(let i=0;i<3;i++)satellite((i-1)*131,-118,-TAU/4,2.3,i<p.count,false,i<p.count?white:'#455578')
  text('‹   '+p.count+'   ›',0,7,42,gold)
  text('← →   SELECT LAUNCH COUNT',0,70,18)
  text('Weapons activate after two seconds in orbit.',0,166,17,dim,'center',0)
  text('Friendly fire can destroy Earth.',0,207,19,pink,'center',0)
  prompt('PRESS FIRE TO LAUNCH')
 }else if(screen==='help'){
  panel('INSTRUCTIONS','PROTECT EARTH   /   CLEAR EVERY THREAT')
  table([['AIM','ARROWS / WASD'],['FIRE ONE SHOT','SPACE'],['LAUNCH FLEET','1 / 2 / 3'],['CYCLE GUN  /  AUTO','Q OR TAB  /  E'],['PAUSE  /  MUTE  /  FULLSCREEN','P  /  M  /  F']],-209)
  text('The yellow satellite fires through your reticle.',0,13,18,gold,'center',0)
  text('Avoid firing into shields or Earth. Five shots max.',0,48,18,white,'center',0)
  text('Rocks wrap. Launches are vulnerable for 2 seconds.',0,83,18,white,'center',0)
  table([['ASTEROID','10'],['ALIEN SHOT','50'],['ALIEN SHIP','100'],['OUTER / MIDDLE / INNER TILE','1 / 2 / 3']],142,35)
  prompt('FIRE  /  MAIN MENU')
 }else if(screen==='settings'){
  panel('SETTINGS','← →  ADJUST     /     FIRE  SELECT')
  menu(settings.map(k=>(k==='demoSound'?'DEMO SOUND':k.toUpperCase())+(['back','controls'].includes(k)?'':'   '+(typeof p[k]==='number'?Math.round(p[k]*100)+'%':p[k]?'ON':'OFF'))),-192,58,254)
 }else if(screen==='controls'){
  panel('CONTROLS',waiting?'PRESS KEY OR GAMEPAD BUTTON   /   ESC CANCEL':'ACTION         KEY         GAMEPAD')
  menu([...Object.keys(keys).map(k=>k.toUpperCase().padEnd(10)+p.keys[k][0].padEnd(15)+(p.buttons[k]??'—')),'RESET DEFAULTS','BACK'],-212,36,246)
 }else if(screen==='pause'){
  panel('PAUSED','LEVEL '+pad(game.s.level));menu(pause,-60,72)
 }else if(screen==='results'){
  const s=game.s,sec=Math.floor(s.duration/1000)
  panel('GAME OVER',s.reason+(game.stock&&s.reason!=='MISSION ENDED'?'  /  EARTH DESTROYED':''))
  text(pad(s.score,9),0,-197,43,gold)
  table([['LEVEL',pad(s.level)],['ACTIVE TIME',pad(Math.floor(sec/60))+':'+pad(sec%60)],['ASTEROIDS DESTROYED',s.rocks],['ALIEN SHIPS DESTROYED',s.ships],['PROJECTILES INTERCEPTED',s.intercepts],['SHOTS FIRED',s.fired],['ACCURACY',s.accuracy.toFixed(1)+'%'],['SATELLITES LOST',s.lost],['FRIENDLY SHIELD HITS',s.friendly],['SHIELD BONUS',s.bonus]],-137,33)
  if(qualifies){
   text('TOP TEN   /   ENTER INITIALS',0,220,18,pink)
   ;[...initials].forEach((v,i)=>text(v,(i-1)*50,270,34,i===cursor?gold:white))
  }
  prompt(saving?'SAVING...':qualifies?'FIRE  /  SAVE SCORE':'FIRE  /  HIGH SCORES')
 }
}
function intermission(){
 const g=game,t=g.elapsed
 panel('LEVEL '+pad(g.s.level)+' COMPLETE','SHIELD PRESERVATION')
 for(let i=2;i>=0;i--){
  let y=-189+(2-i)*52
  text(labels[i],-290,y,21,c.colors[i],'left')
  if(t>.8+(2-i)*.55)text(pad(g.left[i])+' × '+c.bonus[i]+'    +'+pad(g.left[i]*c.bonus[i],3),290,y,21,white,'right')
 }
 text('BONUS   +'+Math.round(g.prize*Math.min(1,t/3)),0,-5,27,gold)
 text('TOTAL   '+pad(g.s.score,9),0,43,21)
 if(g.repaired){
  text('SHIELD REPAIRS',0,117,20,pink)
  g.counts().forEach((n,i)=>text(labels[i]+'  '+g.left[i]+' → '+n,0,166+i*36,18,c.colors[i]))
  prompt(t>=c.breakTime-c.countdown?'NEXT LEVEL IN '+Math.ceil(c.breakTime-t):'FIRE  /  CONTINUE')
 }
}
function draw(dt){
 zones=[];setGlow(p.glow);sky(time)
 if(screen==='title'||screen==='scores')backdrop()
 if(screen==='title')title()
 else if(['game','pause','death','results'].includes(screen)){
  const g=game,age=time-entered
  const exploded=['death','results'].includes(screen)&&g.stock&&g.s.reason!=='MISSION ENDED'
  const j=p.shake?flash*9:0
  at(rand(-j,j),rand(-j,j),()=>{
   if(!exploded)world(g)
   else if(screen==='death'){
    ring(0,0,age*215,cyan,3,14)
    if(age<.25)ring(0,0,c.earth,white,4,30,0,TAU,white)
   }
   if(screen==='game'&&g.mode==='play'||screen==='pause')action(g)
   for(const f of fx){
    x.globalAlpha=Math.min(1,f.life*3)
    if(f.points)text('+'+f.points,f.x,f.y,16,f.color)
    else line([f.x,f.y,f.x+f.u*.047,f.y+f.v*.047],f.color,1.7,4)
    x.globalAlpha=1
    if(screen!=='pause'){f.x+=dt*f.u;f.y+=dt*f.v;f.life-=dt}
   }
   fx=fx.filter(f=>f.life>0)
  })
  hud(g,best())
  if(screen==='game'){
   if(g.mode==='break')intermission()
   else if(!g.fleet.length&&!g.clear)text('PRESS FIRE TO LAUNCH  /  '+(g.east?'EAST':'WEST'),0,333,21,gold)
  }else if(screen!=='death')overlay()
 }else overlay()
 if(time<until&&screen!=='pause')text(noticeText,0,screen==='game'?-355:308,17,gold)
 if(temporary.size&&screen!=='game')text([...temporary].join(' + ')+' SAVED FOR THIS TAB ONLY',0,438,14,gold)
}
let last=performance.now(),acc=0
function frame(now){
 const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now;time+=dt;flash=Math.max(0,flash-dt)
 poll()
 if(screen==='game'){
  acc+=dt
  while(acc>=1/c.hz){
   game.step(1/c.hz,Number(down('right'))-Number(down('left')),Number(down('down'))-Number(down('up')))
   if(!p.auto&&game.manual==null&&game.gun)game.manual=game.gun.i
   acc-=1/c.hz
  }
 }
 if(screen==='death'&&time-entered>3)results()
 if(screen==='title'||screen==='scores'){
  const event=demo.update(dt)
  if(event==='destroyed'&&autoScores)go('title')
  if(event==='reset'&&screen==='title')entered=time
  if(autoScores&&time-entered>=demo.a.highScoreDuration)go('title')
  else if(screen==='title'&&demo.age===null&&time-entered>=demo.a.menuDuration){
   go('scores');autoScores=true
  }
 }
 draw(dt);requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

