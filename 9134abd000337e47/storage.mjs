export const version='1.1.0'
export const browserEdition=document.documentElement.dataset.edition==='browser'
export const temporary=new Set()

async function json(url,data){
 const r=await fetch(url,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:true}:{})
 if(!r.ok)throw Error(r.status)
 return r.json()
}

const settingsKey='orbital-defense:settings'
let db,top=[],prefs={}
const sessionGames=[]

function openDatabase(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('orbital-defense',1)
  request.onupgradeneeded=()=>{
   const games=request.result.createObjectStore('games',{autoIncrement:true})
   // Equal keys are ordered by insertion ID, just like SQLite.
   games.createIndex('ranking',['negativeScore','negativeLevel','stats.duration'])
  }
  request.onsuccess=()=>resolve(request.result)
  request.onerror=request.onblocked=()=>reject(request.error)
 })
}

function readTop(){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('games')
  const cursor=tx.objectStore('games').index('ranking').openCursor()
  const rows=[]
  cursor.onsuccess=()=>{
   const item=cursor.result
   if(!item)return
   const {initials,stats:{score,level,duration}}=item.value
   rows.push({initials,score,level,duration})
   if(rows.length<10)item.continue()
  }
  tx.oncomplete=()=>resolve(rows)
  tx.onabort=()=>reject(tx.error)
 })
}

export async function loadState(){
 if(!browserEdition)return json('/api')
 const config=await json(new URL('./game_config.json',import.meta.url))
 try{
  prefs=JSON.parse(localStorage.getItem(settingsKey)||'{}')||{}
  localStorage.setItem(settingsKey,JSON.stringify(prefs))
 }catch{temporary.add('SETTINGS')}
 try{
  db=await openDatabase()
  top=await readTop()
 }catch{temporary.add('SCORES')}
 return {config,scores:top,prefs}
}

export async function saveSettings(data){
 if(!browserEdition)return json('/api/settings',data)
 prefs=data
 try{localStorage.setItem(settingsKey,JSON.stringify(data))}
 catch{temporary.add('SETTINGS')}
}

export async function saveGame(data){
 const entry={...data,version}
 if(!browserEdition){
  await json('/api/games',entry)
  return (await json('/api')).scores
 }
 const {score,level,duration}=data.stats
 const row={...entry,negativeScore:-score,negativeLevel:-level,completedAt:new Date().toISOString()}
 if(!temporary.has('SCORES')){
  try{
   await new Promise((resolve,reject)=>{
    const tx=db.transaction('games','readwrite')
    tx.oncomplete=resolve
    tx.onabort=()=>reject(tx.error)
    tx.objectStore('games').add(row)
   })
   top=await readTop()
   return top
  }catch{temporary.add('SCORES')}
 }
 sessionGames.push(row)
 top=[...top,{initials:data.initials,score,level,duration}]
  .sort((a,b)=>b.score-a.score||b.level-a.level||a.duration-b.duration).slice(0,10)
 return top
}
