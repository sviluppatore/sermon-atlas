const uid=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16).padStart(8,'0')).join('')
function source(name,rows,raw){return {id:uid(),name,rows,ranges:[],raw}}
function sermon(src){return {id:uid(),sources:[src],meta:{},labels:[]}}
function validate(value){
 const ids=new Set()
 function check(ok){if(!ok)throw Error('Invalid or unsupported library')}
 function identify(item){
  check(typeof item.id==='string'&&/^[a-z0-9-]{1,64}$/i.test(item.id)&&!ids.has(item.id))
  ids.add(item.id)
 }
 if(Array.isArray(value)){
  value={version:1,sermons:value.map(pair=>{
   check(Array.isArray(pair)&&pair.length===2)
   return sermon(source(...pair))
  })}
 }
 check(value.version===1&&Array.isArray(value.sermons))
 for(const s of value.sermons){
  identify(s)
  if(s.meta===undefined)s.meta={}
  if(s.labels===undefined)s.labels=[]
  check(s.meta&&Object.getPrototypeOf(s.meta)===Object.prototype&&Object.entries(s.meta).every(([k,v])=>(Object.hasOwn(fields,k)||k==='passageMode'&&v==='manual')&&typeof v==='string'))
  check(Array.isArray(s.labels)&&s.labels.every(tag=>typeof tag==='string'&&tag.trim()&&!tag.includes(',')))
  check(Array.isArray(s.sources)&&s.sources.length)
  for(const f of s.sources){
   identify(f)
   check(f.raw===undefined||typeof f.raw==="string")
   check(typeof f.name==='string'&&supported.test(f.name)&&Array.isArray(f.rows)&&f.rows.length)
   if(f.excluded!==undefined){
    let last=-1
    check(Array.isArray(f.excluded))
    for(const range of f.excluded){
     check(Array.isArray(range)&&range.length===2&&range.every(Number.isInteger)&&range[0]>last&&range[0]<=range[1]&&range[1]<f.rows.length)
     last=range[1]
    }
   }
   if(f.cuts!==undefined){
    check(Array.isArray(f.excluded)&&Array.isArray(f.cuts))
    const seen=new Set()
    for(const cut of f.cuts){
     check(Array.isArray(cut)&&cut.length===3&&cut.every(Number.isInteger))
     const [j,a,b]=cut
     check(!seen.has(j)&&j>=0&&j<f.rows.length&&a>=0&&a<b&&b<=f.rows[j][1].length)
     seen.add(j)
    }
   }
   checkAnnotations(f,check)
   if(f.ranges===undefined)f.ranges=[]
   check(Array.isArray(f.ranges)&&f.ranges.every(r=>typeof r.tag==='string'&&r.tag.trim()&&!r.tag.includes(',')&&Number.isInteger(r.start)&&Number.isInteger(r.end)&&r.start>=0&&r.start<=r.end&&r.end<f.rows.length))
   for(const row of f.rows){
    check(Array.isArray(row)&&row.length===2&&row.every(v=>typeof v==='string'&&v.trim()))
    check((/\.vtt$/i.test(f.name)?/^\d+(?::\d\d){1,2}[.,]\d+$/:/^Line [1-9]\d*$/).test(row[0]))
   }
  }
 }
 if(value.separate!==undefined){
  const sources=new Set(value.sermons.flatMap(s=>s.sources.map(f=>f.id)))
  check(Array.isArray(value.separate)&&value.separate.every(x=>typeof x==='string'&&x.split(':').length===2&&x.split(':').every(id=>sources.has(id))))
 }
 checkOutlines(value,check,identify)
 return value
}
let library=validate(JSON.parse($('data').textContent))
function project(){
 return library.sermons.flatMap(s=>s.sources.map(f=>({...cleanIndex(f),s,f})))
}
function changed(){
 db=project()
 persist()
 init()
}
function downloadFile(name,text,type){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type}))
 a.download=name
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('backup').onclick=()=>downloadFile('Sermon Atlas backup.json',JSON.stringify(library),'application/json')
$('restore').onchange=async e=>{
 try{
  const file=e.target.files[0]
  let raw=await file.text()
  if(/\.html?$/i.test(file.name)){
   // Extract only serialized JSON. Never load the supplied document.
   raw=raw.match(/<script\b(?=[^>]*\bid=["']?data\b)(?=[^>]*application\/json)[^>]*>([\s\S]*?)<\/script>/i)?.[1]
  }
  const incoming=validate(JSON.parse(raw))
  const count=incoming.sermons.reduce((n,s)=>n+s.sources.length,0)
  if(!confirm('Restore '+incoming.sermons.length+' sermons ('+count+' sources) and '+(incoming.outlines?.length||0)+' outlines? This replaces all current sermons and '+drafts().length+' outlines. Cancel to back up first.'))return
  outlineIndex=0
  if(hosted&&$('autoSync').checked){
   setAutomatic(false)
   syncMessage('Restore paused automatic sync. Review the library before syncing.')
  }
  library=incoming
  note='Restored library. '
  for(const el of document.querySelectorAll('#advanced input,#advanced select,#q,#filter,#custom'))el.value=''
  question=focusId=''
  researchResults=null
  bookIndex=-1
  shelf='All'
  mode=0
  changed()
 }catch{ $('status').textContent='Cannot restore this file. Choose a valid Atlas backup or saved HTML copy.' }
 finally{e.target.value=''}
}
