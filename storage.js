// One record per app location. Compare revisions inside the write transaction.
let storage, revision=null, pending=Promise.resolve(), unsaved=false
let locationKey=location.pathname
function storageStatus(message){$('storage').textContent=message}
function openLibrary(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('sermon-atlas',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('libraries')
  req.onerror=req.onblocked=()=>reject(Error('Storage unavailable'))
  req.onsuccess=()=>{
   storage=req.result
   storage.onversionchange=()=>storage.close()
   const read=storage.transaction('libraries').objectStore('libraries').get(locationKey)
   read.onsuccess=()=>resolve(read.result)
   read.onerror=()=>reject(read.error)
  }
 })
}
function writeLibrary(){
 return new Promise((resolve,reject)=>{
  const tx=storage.transaction('libraries','readwrite')
  const store=tx.objectStore('libraries')
  const read=store.get(locationKey)
  const next=uid()
  tx.onabort=()=>reject(Error('Save failed'))
  tx.oncomplete=()=>{revision=next;resolve()}
  read.onsuccess=()=>{
   if((read.result?.revision??null)!==revision){tx.abort();return}
   try{store.put({revision:next,library,syncBase},locationKey)}
   catch{tx.abort()}
  }
 })
}
let saveTimer
function scheduleSave(){
 clearTimeout(saveTimer)
 unsaved=true
 storageStatus('Saving…')
 saveTimer=setTimeout(persist,450)
}
function persist(fromSync=false){
 clearTimeout(saveTimer)
 saveTimer=null
 unsaved=true
 storageStatus('Saving…')
 const task=pending=pending.then(writeLibrary).then(()=>{
  if(task===pending&&!saveTimer){unsaved=false;storageStatus('Saved in this browser · Keep a separate backup');if(!fromSync)queueSync()}
 }).catch(()=>{
  storageStatus('Changes in this tab only. Storage failed or another tab changed the library. Download a backup before closing.')
 })
}
window.addEventListener('beforeunload',e=>{
 if(unsaved){e.preventDefault();e.returnValue=true}
})
async function start(){
 document.body.inert=true
 try{
  if(yuno){
   await identifySession()
   locationKey+=':ynh:'+portalUser
  }
  const stored=await openLibrary()
  if(stored){
   const saved=validate(stored.library)
   revision=stored.revision
   syncBase=stored.syncBase||null
   if((library.sermons.length||drafts().length)&&JSON.stringify(saved)!==JSON.stringify(library)){
    if(confirm('This copy differs from browser storage. OK opens the browser library. Cancel opens the embedded copy in memory without overwriting stored changes.')){
     library=saved
    }else{storage.close();throw Error('Snapshot only')}
   }else library=saved
   storageStatus('Loaded from this browser · Keep a separate backup')
  }else if((library.sermons.length||drafts().length))persist()
  else storageStatus('Autosave available in this browser')
 }catch{
  storage?.close()
  storageStatus('Tab only · Download a backup before closing')
 }finally{
  if(yuno&&!portalUser){
   const message=document.createElement('p')
   message.textContent='Sign in through YunoHost to open your library. Reconnect and reload if your session expired.'
   document.body.replaceChildren(message)
   document.body.inert=false
   return
  }
  db=project()
  init()
  try{await startAutomatic()}catch{syncMessage('Choose Sync now to reconnect.')}
  document.body.inert=false
 }
}
