let slide=0,readingSize=30,wake=null
function preach(n=0){
 const o=draft()
 slide=Math.max(0,Math.min(n,o.parts.length-1))
 const p=o.parts[slide]
 const dialog=$('pulpit')
 if(!dialog.open){
  dialog.showModal()
  keepAwake()
 }
 $('sermonPage').innerHTML='<small>'+esc([o.title,o.passage].filter(Boolean).join(' · '))+'</small>'+
  '<h2>'+esc(p.heading)+'</h2>'+(slide===0&&o.idea?'<b>'+esc(o.idea)+'</b>':'')+
  '<p>'+esc(p.notes)+'</p>'+p.clips.map(c=>{
   const f=db.find(d=>d.f.id===c.source).f
   return '<blockquote>'+esc(quote(f,c))+'</blockquote><small>'+esc(f.name+' · '+f.rows[c.start][0])+'</small>'
  }).join('')
 $('sermonPage').scrollTop=0
 $('sectionCount').textContent=(slide+1)+' / '+o.parts.length
 $('prior').disabled=!slide
 $('following').disabled=slide===o.parts.length-1
}
function resizePage(change){
 readingSize=Math.min(64,Math.max(18,readingSize+change))
 $('sermonPage').style.fontSize=readingSize+'px'
}
async function keepAwake(){
 try{
  const lock=await navigator.wakeLock.request('screen')
  if(!$('pulpit').open){lock.release();return}
  wake=lock
  $('awake').textContent='Screen awake'
  lock.onrelease=()=>{$('awake').textContent='Check screen timeout'}
 }catch{$('awake').textContent='Check screen timeout'}
}
$('pulpit').onclose=()=>{wake?.release();wake=null}
$('pulpit').onkeydown=e=>{
 if(e.key==='ArrowRight')preach(slide+1)
 if(e.key==='ArrowLeft')preach(slide-1)
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&$('pulpit').open)keepAwake()
})
if(document.querySelector('meta[name=atlas-hosted]')&&location.protocol!=='file:'){
 $('installHelp').hidden=false
 if(isSecureContext&&'serviceWorker' in navigator){
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready)
   .then(()=>{$('offlineState').textContent='App available offline'})
   .catch(()=>{$('offlineState').textContent='Offline setup failed. Reconnect and reload.'})
 }
}
