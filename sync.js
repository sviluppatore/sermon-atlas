// Optional same-origin sync. The key is kept only in this tab.
let syncBase=null,sessionKey='',syncBusy=false
const hosted=!!document.querySelector('meta[name=atlas-hosted]')&&isSecureContext&&/^https?:$/.test(location.protocol)
const yuno=document.querySelector('meta[name=atlas-hosted]')?.content==='yunohost'
let portalUser=''
async function identifySession(){
 if(!hosted)throw Error('HTTPS required')
 const remember=$('trustDevice')
 let name
 if(navigator.onLine){
  const res=await fetch('/api/session',{cache:'no-store',redirect:'error'})
  if(!res.ok)throw Error('Sign in again')
  name=(await res.json()).account
  if(localStorage.getItem('atlas.offline')!==name)localStorage.removeItem('atlas.offline')
 }else name=localStorage.getItem('atlas.offline')
 if(!name||!/^[a-zA-Z0-9_.-]{1,128}$/.test(name))throw Error('Session unavailable')
 portalUser=name
 remember.checked=localStorage.getItem('atlas.offline')===name
 remember.onchange=()=>{
  if(remember.checked&&confirm('Anyone using this browser profile offline could read your saved library. Enable only on your personal device.'))localStorage.setItem('atlas.offline',name)
  else{remember.checked=false;localStorage.removeItem('atlas.offline')}
 }
 syncMessage('YunoHost · '+name)
}
function syncMessage(text){$('syncMessage').textContent=text}
function separateLibrary(){
 const personal={files:[],outlines:drafts(),separate:library.separate||[]}
 const sermons=library.sermons.map(s=>{
  const meta={}
  for(const k of [...Object.keys(fields),"passageMode"])if(s.meta[k]!==undefined)meta[k]=s.meta[k]
  return {id:s.id,meta,sources:s.sources.map(f=>{
   const {id,name,rows,raw,ranges,annotations,reviews,excluded,cuts}=f
   if(excluded!==undefined||raw!==undefined||ranges.length||annotations?.length||reviews?.length||s.labels.length)
    personal.files.push({id,labels:s.labels,raw,ranges,annotations,reviews,excluded,cuts})
   return {id,name,rows}
  })}
 })
 personal.files.sort((a,b)=>a.id.localeCompare(b.id))
 return {archive:{version:1,sermons},personal}
}
function combine(archive,personal){
 const files=new Map(personal.files.map(f=>[f.id,f]))
 for(const s of archive.sermons){
  s.labels=[]
  for(const f of s.sources){
   const entry=files.get(f.id)
   if(!entry)continue
   files.delete(f.id)
   s.labels.push(...entry.labels)
   for(const k of ['raw','ranges','annotations','reviews','excluded','cuts'])if(entry[k]!==undefined)f[k]=entry[k]
  }
  s.labels=labels(s.labels.join(','))
 }
 if(files.size)throw Error('Some personal entries refer to missing sources. Back up both devices before continuing.')
 return validate({...archive,outlines:personal.outlines,separate:personal.separate})
}
async function digest(doc){
 const bytes=new TextEncoder().encode(JSON.stringify(doc))
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('-')
}
async function requestLibrary(key,data){
 const res=await fetch('/api/library',{
  method:data?'PUT':'GET',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(45000),
  headers:{...(yuno?{'X-Atlas-Session':portalUser}:{Authorization:'Bearer '+key}),'Content-Type':'application/json'},
  body:data?JSON.stringify(data):undefined
 })
 if(yuno&&[401,403].includes(res.status))throw Error('Sign in to YunoHost again and reload this page.')
 if(!res.ok)throw Error(({401:'Check your access key.',409:'The archive changed during sync. Try again.',413:'Library exceeds the upload limit.',422:'Archive update refused. Existing source text must be preserved.'})[res.status]||'Check the server and HTTPS proxy.')
 return res.json()
}
function disconnect(){
 sessionKey=''
 $('accessKey').value=''
 $('autoSync').checked=false
 syncMessage('Disconnected. Your local library stays on this device.')
}
let syncTimer
function setAutomatic(enabled){
 $('autoSync').checked=enabled
 if(yuno&&portalUser)localStorage.setItem('atlas.sync.'+portalUser,enabled?'on':'off')
}
function queueSync(delay=1800){
 if(!hosted||!$('autoSync').checked)return
 clearTimeout(syncTimer)
 syncTimer=setTimeout(runAutomatic,delay)
}
function runAutomatic(){
 if(!hosted||!$('autoSync').checked||!(yuno?portalUser:sessionKey)||document.hidden)return
 if(!navigator.onLine){syncMessage('Offline · Will sync when reconnected.');return}
 if(syncBusy||unsaved||document.querySelector('dialog[open]')||document.activeElement.matches('textarea,input:not([type=checkbox]),select'))return
 return syncNow(true)
}
async function startAutomatic(){
 if(!yuno||!storage||!portalUser)return
 if(localStorage.getItem('atlas.sync.'+portalUser)==='off'){
  syncMessage(portalUser+' · Automatic sync paused.')
  return
 }
 if(!syncBase&&(library.sermons.length||drafts().length)){
  syncMessage(portalUser+' · Choose Sync now to connect your existing library.')
  return
 }
 setAutomatic(true)
 await runAutomatic()
}
async function syncNow(auto=false){
 if(syncBusy||!hosted)return
 const key=yuno?portalUser:$('accessKey').value.trim()||sessionKey
 if(!key){syncMessage('Enter the key issued by the church administrator.');return}
 syncBusy=true
 if(saveTimer)persist()
 await pending
 if(!storage||unsaved){syncBusy=false;syncMessage('Local storage unavailable or out of date. Back up before reloading.');return}
 syncMessage('Checking the church archive…')
 const before=revision
 try{
  const remote=await requestLibrary(key)
  if(yuno&&remote.account!==portalUser)throw Error('YunoHost user changed. Reload this page.')
  if(before!==revision||unsaved||document.querySelector('dialog[open]'))throw Error('Local work in progress. Sync again when finished.')
  if(syncBase&&syncBase.account!==remote.account)throw Error('This browser is linked to another account. Use a separate browser profile.')
  const local=separateLibrary()
  const empty={files:[],separate:[],outlines:[]}
  const account=remote.account
  let archive=local.archive,personal=local.personal
  if(!syncBase){
   if(auto&&(!yuno||library.sermons.length||drafts().length))throw Error('Choose Sync now to connect this local library.')
   if(!auto&&!confirm('Connect this browser to '+account+'? Use a private device. Transcripts, filenames, sermon details and grouping are shared with the church. Notes, tags, reviews, raw files and outlines go to your personal server record. Server administrators can access both.'))throw Error('Cancelled.')
   if(remote.archive?.sermons.length){
    if(library.sermons.length||drafts().length){
     if(!confirm('The church archive already exists. Replace this local library and private drafts with the server copy? Cancel and use Backup JSON first to preserve local work.'))throw Error('Cancelled.')
    }
    archive=remote.archive
    personal=remote.personal||empty
   }else if(remote.personal){
    if(!auto&&!confirm('Load the private server copy in place of local drafts?'))throw Error('Cancelled.')
    personal=remote.personal
   }
  }else{
   for(const [n,field] of ['archive','personal'].entries()){
    if(remote.revision[n]===syncBase.revision[n])continue
    if(!remote[field]||remote.revision[n]<syncBase.revision[n])throw Error('Server history changed. Keep a backup and contact your administrator.')
    const dirty=await digest(local[field])!==syncBase[field]
    if(dirty&&JSON.stringify(local[field])!==JSON.stringify(remote[field])){
     if(auto||!confirm('Conflicting '+field+' edits. Cancel to back up first. OK discards your conflicting local edits and loads the server version.'))throw Error('Conflict. Automatic sync paused. Back up locally before resolving.')
    }
    if(n===0)archive=remote.archive
    else personal=remote.personal
   }
  }
  const next=combine(structuredClone(archive),personal)
  const base={account,archive:await digest(archive),personal:await digest(personal)}
  if(before!==revision||unsaved||document.querySelector('dialog[open]'))throw Error('Local work changed. Try again.')
  const send=JSON.stringify(archive)!==JSON.stringify(remote.archive)||JSON.stringify(personal)!==JSON.stringify(remote.personal)
  const updated=send?await requestLibrary(key,{archive,personal,revision:remote.revision}):remote
  if(before!==revision||unsaved||document.querySelector('dialog[open]'))throw Error('Local work changed during sync. Sync again.')
  const refreshed=archive!==local.archive||personal!==local.personal
  const firstConnection=!syncBase
  syncBase={...base,revision:updated.revision}
  sessionKey=key
  $('accessKey').value=''
  if(refreshed){
   library=next
   outlineIndex=0
   mode=0
   db=project()
   init()
  }
  if(firstConnection||send||refreshed||!auto){persist(true);await pending}
  if(unsaved)throw Error('Check local storage before closing.')
  if(yuno&&!auto&&firstConnection)setAutomatic(true)
  syncMessage('Synced as '+account+' · '+new Date().toLocaleTimeString())
 }catch(error){
  if(auto&&error.message.startsWith('Local work')){queueSync();return}
  if(!(error instanceof TypeError)&&error.name!=='TimeoutError')setAutomatic(false)
  syncMessage(error instanceof TypeError?'Cannot reach the server. Local data retained.':error.message)
 }finally{syncBusy=false}
}
if(hosted){
 $('syncPanel').hidden=false
 $('sharingNotice').hidden=false
 if(yuno){
  $('accessKey').hidden=true
  $('disconnect').hidden=true
  $('trustLabel').hidden=false
 }
 $('autoSync').onchange=()=>{
  setAutomatic($('autoSync').checked)
  if($('autoSync').checked)queueSync(0)
  else syncMessage('Automatic sync paused. Use Sync now when ready.')
 }
 setInterval(runAutomatic,60000)
 window.addEventListener('online',()=>queueSync(300))
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)queueSync(500)})
 document.addEventListener('focusout',e=>{
  if(e.target.matches('textarea,input,select'))queueSync()
 })
}
