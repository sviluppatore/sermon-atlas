// The first source is preferred. A query may need evidence from another source.
let groups, suggestions
function groupIndex(){
 groups=new Map()
 suggestions=[]
 const seen=new Map()
 db.forEach((d,i)=>{
  if(!groups.has(d.s))groups.set(d.s,{ids:[],tags:new Set(),labels:allLabels(d.s)})
  const g=groups.get(d.s)
  g.ids.push(i)
  for(const k of d.tags.keys())g.tags.add(k)
  const stem=d.name.split('/').pop().replace(supported,'')
  const date=d.s.meta.date||stem.match(/\d{4}[-_]\d\d[-_]\d\d/)?.[0]?.replaceAll('_','-')
  const title=(d.s.meta.title||stem).toLowerCase().replace(/[\s_-]+/g,' ')
  const signals=[['Same path · review changes',d.name],['Same wording',d.lower.trim()],['Similar title',title],['Same date',date]]
  const matched=new Set()
  for(const [reason,value] of signals){
   if(!value)continue
   const key=reason+'|'+value
   const j=seen.get(key)
   if(j!==undefined&&db[j].s!==d.s&&!matched.has(db[j].s)){
    matched.add(db[j].s)
    const pair=[db[j].f.id,d.f.id].sort().join(':')
    if(!library.separate?.includes(pair))suggestions.push({j,i,reason,pair})
   }
   seen.set(key,i)
  }
 })
 $('review').textContent='Review matches ('+suggestions.length+')'
 $('review').disabled=!suggestions.length
}
function results(term,key,tag){
 const ids=[]
 for(const [s,g] of groups){
  if(key&&!g.tags.has(key)||tag&&!g.labels.some(t=>t.toLowerCase()===tag))continue
  let candidates=g.ids
  if(term){
   const text=candidates.filter(i=>db[i].lower.includes(term))
   if(text.length)candidates=text
   else if(!g.combined.has(normalize(term))&&!Object.keys(fields).some(k=>s.meta[k]?.toLowerCase().includes(term)))
    candidates=candidates.filter(i=>db[i].name.toLowerCase().includes(term))
  }
  if(!candidates.length)continue
  ids.push(candidates.find(i=>db[i].tags.has(key))??
   candidates.find(i=>db[i].f.ranges.some(r=>r.tag.toLowerCase()===tag))??candidates[0])
 }
 return ids
}
function description(i){
 const d=db[i]
 return esc(d.name)+' · '+d.rows.length+' rows · '+d.f.id.slice(0,6)
}
function staleWarning(k){
 const {f}=db[k]
 if(!f.ranges.length||!db.some(d=>d.f!==f&&d.name===f.name&&d.lower!==db[k].lower))return ''
 return '<p role="status">Check excerpt tags · A different version has the same path. Tags remain on their original rows.</p>'
}
function review(){
 $('pairs').innerHTML=suggestions.map(({j,i,reason},n)=>
  '<article><b>'+reason+'</b>'+[j,i].map(k=>'<p><button class=link onclick="readAt('+k+',0)">'+description(k)+'</button><br>'+esc(displayTitle(db[k]))+' · '+esc(metaText(db[k].s))+'</p>'+staleWarning(k)).join('')+
  '<button onclick="groupSources('+j+','+i+')">Group sources</button> <button onclick="dismissPair('+n+')">Keep separate</button></article>').join('')
 if(suggestions.length)$('matches').showModal()
 else $('matches').close()
}
function dismissPair(n){
 ;(library.separate??=[]).push(suggestions[n].pair)
 changed()
 review()
}
function groupSources(a,b){
 const first=db[a].s,second=db[b]?.s
 if(!second||first===second)return
 const conflicts=Object.keys(fields).filter(k=>first.meta[k]&&second.meta[k]&&first.meta[k]!==second.meta[k])
 const warning=conflicts.map(k=>fields[k]+' “'+first.meta[k]+'” replaces “'+second.meta[k]+'”').join('\n')
 if(!confirm('Group '+first.sources.length+' + '+second.sources.length+' sources under '+displayTitle(db[a])+'? All texts and tags stay. The first sermon takes priority for conflicting fields.\n'+warning))return
 for(const k of Object.keys(fields))if(second.meta[k]&&!first.meta[k])first.meta[k]=second.meta[k]
 first.labels=labels([...first.labels,...second.labels].join(','))
 first.sources.push(...second.sources)
 library.sermons.splice(library.sermons.indexOf(second),1)
 changed()
 if($('matches').open)review()
}
function prefer(i){
 const {s,f}=db[i]
 s.sources=[f,...s.sources.filter(x=>x!==f)]
 changed()
}
function splitSource(i){
 const {s,f}=db[i]
 if(!confirm('Make this source a separate sermon with a copy of the shared details and tags?'))return
 s.sources=s.sources.filter(x=>x!==f)
 library.sermons.push({...sermon(f),meta:{...s.meta},labels:[...s.labels]})
 changed()
}
function sourceMenu(i){
 const {s}=db[i],ids=groups.get(s).ids
 return '<details onToggle="if(this.open)fillSources(this,'+i+')"><summary>Sources ('+ids.length+') · View or group</summary><div></div></details>'
}
function fillSources(node,i){
 const {s}=db[i],ids=groups.get(s).ids
 node.querySelector('div').innerHTML=ids.map((k,n)=>'<p><button class=link onclick="readAt('+k+',0)">'+description(k)+'</button> '+(db[k].f.raw!==undefined?'<button onclick="downloadFile(\'Original source.txt\',db['+k+'].f.raw,\'text/plain\')">Original text</button> ':'')+(n?'<button onclick="prefer('+k+')">Use for reading</button>':'Preferred')+(ids.length>1?' <button onclick="splitSource('+k+')">Split</button>':'')+'</p>').join('')+
 '<select aria-label="Other sermon"><option value="">Choose another sermon</option>'+[...groups].filter(([other])=>other!==s).map(([other,g])=>'<option value="'+g.ids[0]+'">'+esc(displayTitle(db[g.ids[0]]))+' · '+description(g.ids[0])+'</option>').join('')+'</select> <button onclick="groupSources('+i+',Number(this.previousElementSibling.value||-1))">Group sources</button>'
}
// Offer only unique, verbatim whole-row matches. Never interpolate time.
function timeLinks(i){
 const {s,f}=db[i],lookup=new Map()
 if(/\.vtt$/i.test(f.name))return lookup
 const seen=new Set(),repeated=new Set()
 for(const [,t] of f.rows){if(seen.has(t))repeated.add(t);seen.add(t)}
 for(const k of groups.get(s).ids){
  if(!/\.vtt$/i.test(db[k].name))continue
  db[k].rows.forEach(([time,t],j)=>{
   if(t.trim().length<24||repeated.has(t)||!seen.has(t))return
   lookup.set(t,lookup.has(t)?'':' <button class=tag onclick="readAt('+k+','+j+')">Matching caption · '+time+'</button>')
  })
 }
 return lookup
}
