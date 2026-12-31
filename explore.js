const canon='Genesis Exodus Leviticus Numbers Deuteronomy Joshua Judges Ruth 1_Samuel 2_Samuel 1_Kings 2_Kings 1_Chronicles 2_Chronicles Ezra Nehemiah Esther Job Psalm Proverbs Ecclesiastes Song_of_Solomon Isaiah Jeremiah Lamentations Ezekiel Daniel Hosea Joel Amos Obadiah Jonah Micah Nahum Habakkuk Zephaniah Haggai Zechariah Malachi Matthew Mark Luke John Acts Romans 1_Corinthians 2_Corinthians Galatians Ephesians Philippians Colossians 1_Thessalonians 2_Thessalonians 1_Timothy 2_Timothy Titus Philemon Hebrews James 1_Peter 2_Peter 1_John 2_John 3_John Jude Revelation'.split(' ').map(x=>x.replaceAll('_',' '))
const chapters=[50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22]
const normalize=x=>x.toLowerCase().replace(/\bpsalms\b/g,'psalm').replace(/\s+chapter\s+/g,' ').replace(/\s+/g,' ').trim()
// Compute from the current cleaned sources. Only editorial choices are shared.
function inferPassage(ids){
 const candidates=new Map()
 for(const i of ids){
  const {body,name}=db[i],local=new Map()
  for(const m of body.matchAll(refs)){
   const book=canon.findIndex(b=>normalize(b)===normalize((m[1]||'')+m[2]))
   if(book<0||+m[3]<1||+m[3]>chapters[book])continue
   const key=canon[book]+' '+Number(m[3])
   const before=body.slice(Math.max(0,m.index-105),m.index)
   const after=body.slice(m.index+m[0].length,m.index+m[0].length+95)
   const opening=m.index<Math.min(6000,Math.max(350,body.length*.35))
   const cue=/\b(?:turn|open|join me|take your bibles?|bibles? this morning|our (?:main )?(?:text|passage|scripture)|preaching from|sermon text|today['’]s (?:text|passage))\b[^.!?…]{0,64}$/i.test(before)||
    /^[, ]*(?:in your bibles|if you['’]re not already|and (?:in just a moment )?we['’]ll read|is our (?:passage|text))/i.test(after)
   const range=m[4]&&after.match(/^\s*(?:[-–]|through|to|and)\s*(\d{1,3})\b/i)
   const last=range&&+range[1]>+m[4]&&(!/and/i.test(range[0])||+range[1]===+m[4]+1)?range[1]:null
   const score=(opening?3:0)+(cue?7:0)+(last?3:0)+(m.index===0?1:0)
   const c=local.get(key)||{score:-1,count:0}
   c.count++
   if(score>c.score)Object.assign(c,{score,opening,cue,last,
    value:key+(m[4]?':'+m[4]+(last?'-'+last:''):''),
    evidence:name+' · …'+before+m[0]+after+'…'})
   local.set(key,c)
  }
  for(const [key,c] of local){
   c.score+=Math.min(4,(c.count-1)*2)
   if(!c.opening&&!c.cue)continue
   if(!candidates.has(key)||candidates.get(key).score<c.score)candidates.set(key,c)
  }
 }
 const [best,next]=[...candidates.values()].sort((a,b)=>b.score-a.score)
 if(!best||best.score<6||next&&best.score-next.score<2)return null
 best.confidence=best.cue&&best.opening?'High':'Moderate'
 return best
}
function automatic(s){return !s.meta.passage?.trim()&&s.meta.passageMode!=='manual'}
function passageFor(s){
 return automatic(s)?groups.get(s)?.inferred?.value||'':s.meta.passage||''
}
function primaryKeys(s){
 const text=normalize(s.meta.passage||''),set=new Set()
 for(const m of text.matchAll(refs)){
  const book=normalize((m[1]||'')+m[2])
  set.add(book)
  set.add(book+' '+m[3])
  if(m[4])set.add(book+' '+m[3]+':'+m[4])
  else{
   const end=Number(text.slice(m.index+m[0].length).match(/^\s*[-–]\s*(\d{1,3})/)?.[1])
   for(let n=Number(m[3])+1;n<=Math.min(end,150);n++)set.add(book+' '+n)
  }
 }
 if(text)set.add(text)
 return set
}
function fillOptions(id,values,placeholder){
 const el=$(id),old=el.value
 el.innerHTML='<option value="">'+placeholder+'</option>'+values.map(v=>'<option>'+esc(v)+'</option>').join('')
 if(values.includes(old))el.value=old
}
function setupExplore(){
 for(const k of ['speaker','series','service'])fillOptions(k,[...new Set(library.sermons.map(s=>s.meta[k]).filter(Boolean))].sort(),'Any '+k)
 for(const [s,g] of groups){
  g.inferred=inferPassage(g.ids)
  g.primary=primaryKeys({meta:{passage:passageFor(s)}})
  g.custom=new Set()
  for(const label of g.labels)for(const key of primaryKeys({meta:{passage:label}}))g.custom.add(key)
  g.mentions=new Set()
  for(const k of g.tags)if(!themes[k]){
   g.mentions.add(normalize(k))
   g.mentions.add(normalize(k.replace(/ \d+(:\d+)?$/,'')))
  }
  g.combined=new Set([...g.primary,...g.custom,...g.mentions])
 }
}
function refine(ids){
 const passage=normalize($('primary').value),start=$('fromDate').value,end=$('toDate').value
 return ids.filter(i=>{
  const {s}=db[i],m=s.meta
  return ['speaker','series','service'].every(k=>!$(k).value||m[k]===$(k).value)&&
   (!passage||groups.get(s).primary.has(passage))&&
   (!start||m.date>=start)&&(!end||m.date&&m.date<=end)
 })
}
function clearFilters(){
 for(const el of document.querySelectorAll('#advanced input,#advanced select,#q,#filter,#custom'))el.value=''
 note=''
 render()
}
function timeline(ids){
 const sorted=ids.slice().sort((a,b)=>(db[b].s.meta.date||'').localeCompare(db[a].s.meta.date||''))
 const years=new Map()
 for(const i of sorted){
  const year=db[i].s.meta.date?.slice(0,4)||'Undated'
  if(!years.has(year))years.set(year,[])
  years.get(year).push(i)
 }
 return '<h2>Preaching timeline</h2><p>Newest first · Date filters exclude undated sermons.</p>'+[...years].map(([year,list])=>
  '<details open class=period><summary>'+esc(year)+' · '+list.length+'</summary>'+list.map(i=>'<p>'+esc(db[i].s.meta.date||'Undated')+' &nbsp; <button class=link onclick="openResult('+i+')">'+esc(displayTitle(db[i]))+'</button> · '+esc(metaText(db[i].s))+'</p>').join('')+'</details>').join('')
}
function openResult(i){
 const d=db[i],term=$('q').value.toLowerCase().trim()
 const p=term?d.lower.indexOf(term):-1
 readAt(i,rowAt(d,p>=0?p:d.tags.get($('filter').value)||0))
}
const coverageViews={combined:'All references',primary:'Primary passages',custom:'Scripture tags',mentions:'Detected mentions'}
function coverageHit(i,target,field){
 const s=db[i].s,g=groups.get(s),key=normalize(target)
 let source=i,start=0,end=0,located=false
 const reasons=[]
 if(['combined','primary'].includes(field)&&g.primary.has(key))reasons.push((automatic(s)?'Automatic primary · ':'Primary · ')+passageFor(s))
 if(['combined','custom'].includes(field)&&g.custom.has(key)){
  const matches=t=>primaryKeys({meta:{passage:t}}).has(key)
  reasons.push('Tag · '+g.labels.filter(matches).join(', '))
  for(const k of g.ids){
   const range=db[k].f.ranges.find(x=>matches(x.tag))
   if(range){source=k;start=range.start;end=range.end;located=true;break}
  }
 }
 // Even a metadata-only filter can open the referenced text when available.
 for(const k of g.ids){
  const tag=[...db[k].tags.keys()].find(x=>!themes[x]&&(normalize(x)===key||normalize(x).startsWith(key+' ')))
  if(!tag)continue
  if(field==='combined'||field==='mentions')reasons.push('Mention · '+tag)
  if(!located){source=k;start=end=rowAt(db[k],db[k].tags.get(tag));located=true}
  break
 }
 if(!located)reasons.push('No matching text location · opens beginning')
 return '<p><button class=link onclick="readAt('+source+','+start+','+end+')">'+esc(displayTitle(db[i]))+'</button> · '+esc(s.meta.date||'Undated')+' · '+esc(reasons.join(' / '))+'</p>'
}
let coverageKind='combined',bookIndex=-1,chapterIndex=0
function heatmap(ids){
 const field=coverageKind
 const records=ids.map(i=>groups.get(db[i].s)[field])
 const cells=bookIndex<0?canon:Array.from({length:chapters[bookIndex]},(_,n)=>canon[bookIndex]+' '+(n+1))
 const counts=cells.map(name=>records.filter(set=>set.has(normalize(name))).length)
 const peak=Math.max(1,...counts)
 const missing=records.filter(set=>!canon.some(b=>set.has(normalize(b)))).length
 const target=bookIndex<0?'':canon[bookIndex]+(chapterIndex?' '+chapterIndex:'')
 let html='<h2>Bible coverage</h2><div class=row>'+Object.keys(coverageViews).map(k=>'<button class="'+(field===k?'on':'')+'" onclick="coverageKind=\''+k+'\';render()">'+coverageViews[k]+'</button>').join('')+'</div>'+
 '<p>'+({combined:'Includes main passages, Scripture tags and mentions in the transcript.',primary:'Shows the main passage for each sermon. You can review and correct automatic choices below.',custom:'Shows passages you tagged on sermons or excerpts.',mentions:'Shows references found in the transcript, including brief mentions.'})[field]+' Select a book, then a chapter to see the sermons.</p><small>Each sermon counts once per book or chapter. '+missing+' without a recognized book in this view.</small>'
 if(field==='primary'){
  const pending=ids.filter(i=>automatic(db[i].s)||!passageFor(db[i].s))
  html+='<details><summary>Review automatic and unassigned passages · '+pending.length+'</summary>'+pending.map(i=>{
   const s=db[i].s,g=groups.get(s)
   return '<p><button class=link onclick="edit('+i+')">'+esc(displayTitle(db[i]))+'</button> · '+esc(passageFor(s)?passageFor(s)+' · '+g.inferred.confidence+' confidence':'Unassigned')+'</p>'
  }).join('')+'</details>'
 }
 if(target)html+='<p><button class=link onclick="bookIndex=-1;render()">All books</button> / '+target+'</p>'
 html+='<div class=heat>'+cells.map((name,j)=>'<button style="background-color:rgba(56,151,120,'+(counts[j]?0.14+0.45*counts[j]/peak:0)+')" onclick="'+(bookIndex<0?'bookIndex='+j+';chapterIndex=0':'chapterIndex='+(j+1))+';render()">'+name+' <b>'+counts[j]+'</b></button>').join('')+'</div>'
 if(target){
  const hits=ids.filter((i,n)=>records[n].has(normalize(target)))
  html+='<h3>'+target+' · '+hits.length+(hits.length===1?' sermon':' sermons')+'</h3>'+hits.map(i=>coverageHit(i,target,field)).join('')
 }
 return html
}
