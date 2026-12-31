const canon='Genesis Exodus Leviticus Numbers Deuteronomy Joshua Judges Ruth 1_Samuel 2_Samuel 1_Kings 2_Kings 1_Chronicles 2_Chronicles Ezra Nehemiah Esther Job Psalm Proverbs Ecclesiastes Song_of_Solomon Isaiah Jeremiah Lamentations Ezekiel Daniel Hosea Joel Amos Obadiah Jonah Micah Nahum Habakkuk Zephaniah Haggai Zechariah Malachi Matthew Mark Luke John Acts Romans 1_Corinthians 2_Corinthians Galatians Ephesians Philippians Colossians 1_Thessalonians 2_Thessalonians 1_Timothy 2_Timothy Titus Philemon Hebrews James 1_Peter 2_Peter 1_John 2_John 3_John Jude Revelation'.split(' ').map(x=>x.replaceAll('_',' '))
const chapters=[50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22]
const normalize=x=>x.toLowerCase().replace(/\bpsalms\b/g,'psalm').replace(/\s+chapter\s+/g,' ').replace(/\s+/g,' ').trim()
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
  g.primary=primaryKeys(s)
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
 if(['combined','primary'].includes(field)&&g.primary.has(key))reasons.push('Primary · '+s.meta.passage)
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
 '<p>Each sermon counts once per cell. All references includes primary passages, custom tags and transcript mentions. 66-book Protestant canon · '+missing+' filtered sermons without a recognized book in this view. Counts cover imported sermons only. A zero may reflect missing transcripts or unrecognized references.</p>'
 if(target)html+='<p><button class=link onclick="bookIndex=-1;render()">All books</button> / '+target+'</p>'
 html+='<div class=heat>'+cells.map((name,j)=>'<button style="background-color:rgba(56,151,120,'+(counts[j]?0.14+0.45*counts[j]/peak:0)+')" onclick="'+(bookIndex<0?'bookIndex='+j+';chapterIndex=0':'chapterIndex='+(j+1))+';render()">'+name+' <b>'+counts[j]+'</b></button>').join('')+'</div>'
 if(target){
  const hits=ids.filter((i,n)=>records[n].has(normalize(target)))
  html+='<h3>'+target+' · '+hits.length+(hits.length===1?' sermon':' sermons')+'</h3>'+hits.map(i=>coverageHit(i,target,field)).join('')
 }
 return html
}
