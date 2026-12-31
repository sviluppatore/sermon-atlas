let focusId=''
function evidence(i){
 const g=groups.get(db[i].s),map=new Map()
 for(const k of g.ids){
  const d=db[k]
  for(const [tag,pos] of d.tags){
   const id=(themes[tag]?'Theme · ':'Mention · ')+tag
   if(!map.has(id))map.set(id,[k,rowAt(d,pos)])
  }
  for(const x of d.f.ranges)map.set('Tag · '+x.tag.toLowerCase(),[k,x.start])
 }
 for(const tag of g.labels){
  const id='Tag · '+tag.toLowerCase()
  if(!map.has(id))map.set(id,[i,null])
 }
 for(const ref of g.primary){
  const found=[...map].find(([key])=>key.startsWith('Mention · ')&&normalize(key.slice(10))===ref)
  map.set('Primary · '+ref,found?.[1]||[i,null])
 }
 return map
}
function endpoint(pair){
 const [i,r]=pair,d=db[i]
 return '<button class="endpoint" onclick="readAt('+i+','+(r??0)+')"><b>'+esc(displayTitle(d))+'</b><br><small>'+esc(r===null?'Metadata · opens beginning':d.name+' · '+d.rows[r][0])+'</small></button>'
}
function connections(ids){
 const anchor=ids.find(i=>db[i].s.id===focusId)??ids[0]
 if(anchor===undefined)return '<p>No sermons match the filters.</p>'
 const origin=evidence(anchor),links=[]
 for(const i of ids){
  if(i===anchor)continue
  const other=evidence(i)
  const reasons=[...origin.keys()].filter(k=>other.has(k))
  if(reasons.length)links.push({i,other,reasons})
 }
 links.sort((a,b)=>b.reasons.length-a.reasons.length)
 const options=ids.map(i=>'<option value="'+db[i].s.id+'" '+(i===anchor?'selected':'')+'>'+esc(displayTitle(db[i])+' · '+(db[i].s.meta.date||db[i].name))+'</option>').join('')
 return '<h2>Sermon connections</h2><label>Start from <select id=anchor onchange="focusId=this.value;render()">'+options+'</select></label><p>'+links.length+' connected sermons within these filters. Select either end to inspect the source. A shared word can be incidental.</p>'+
 links.slice(0,limit).map(({i,other,reasons})=>'<article><h3>'+esc(displayTitle(db[i]))+'</h3>'+reasons.map(k=>'<div class=edge>'+endpoint(origin.get(k))+'<span>'+esc(k)+'</span>'+endpoint(other.get(k))+'</div>').join('')+
 '<button class=link onclick="focusId=db['+i+'].s.id;render()">Explore from here →</button></article>').join('')+
 (links.length>limit?'<button onclick="limit+=30;render(true)">More connections</button>':'')
}
