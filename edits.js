const fields={title:'Title',speaker:'Speaker',date:'Preaching date',series:'Series',service:'Service',passage:'Primary passage'}
function labels(text){
 const unique=new Map()
 for(const v of text.split(','))if(v.trim())unique.set(v.trim().toLowerCase(),v.trim())
 return [...unique.values()]
}
function allLabels(s){
 return labels([...s.labels,...s.sources.flatMap(f=>f.ranges.map(r=>r.tag))].join(','))
}
function listLabels(){
 return labels(library.sermons.flatMap(allLabels).join(',')).sort((a,b)=>a.localeCompare(b))
}
function refreshLabels(){
 const current=$('custom').value
 $('custom').innerHTML='<option value="">All custom tags</option>'+listLabels().map(tag=>'<option value="'+esc(tag.toLowerCase())+'">'+esc(tag)+'</option>').join('')
 $('custom').value=current
 if($('custom').selectedIndex<0)$('custom').selectedIndex=0
}
function manage(){
 const from=$('custom').value
 if(!from)return alert('Select a custom tag first. Add tags using Edit sermon.')
 const input=prompt('Rename this tag everywhere. Enter another existing tag to merge, or leave blank to remove it.', $('custom').selectedOptions[0].text)
 if(input===null||input.includes(','))return
 const to=input.trim()
 if(!confirm((to?'Change this tag to “'+to+'”':'Remove this tag')+' across all sermons and excerpts?'))return
 for(const s of library.sermons){
  s.labels=labels(s.labels.map(x=>x.toLowerCase()===from?to:x).join(','))
  for(const f of s.sources){
   for(const r of f.ranges)if(r.tag.toLowerCase()===from)r.tag=to
   f.ranges=f.ranges.filter(r=>r.tag)
  }
 }
 changed()
 $('custom').value=to.toLowerCase()
 render()
}
function displayTitle(d){return d.s.meta.title||d.name.split('/').pop().replace(supported,'').replaceAll('_',' ')}
function metaText(s){return Object.keys(fields).slice(1).map(k=>k==='passage'?(passageFor(s)&&(automatic(s)?'Suggested passage · ':'Primary · ')+passageFor(s)):s.meta[k]).filter(Boolean).join(' · ')}
function edit(i){
 const {s}=db[i]
 const guess=groups.get(s).inferred
 $('editFields').innerHTML=Object.entries(fields).map(([k,label])=>'<label>'+label+'<input name="'+k+'" type="'+(k==='date'?'date':'text')+'" value="'+esc(k==='passage'?passageFor(s):s.meta[k]||'')+'"></label>').join('')+
 '<label><input type=checkbox id=autoPassage '+(automatic(s)?'checked':'')+'> Assign primary passage automatically</label>'+
 '<small>'+(guess?esc(guess.value+' · '+guess.confidence+' confidence')+'<br>'+esc(guess.evidence):'No clear primary passage detected.')+'<br>Editing the passage turns off automatic assignment. Save an empty field with automatic assignment off to leave it unassigned.</small>'+
 '<label>Custom tags · separate with commas<input name="labels" value="'+esc(s.labels.join(', '))+'"></label><small>Existing tags · '+esc(listLabels().join(', ')||'None yet')+'</small>'
 const input=$('editForm').elements.passage
 input.oninput=()=>{$('autoPassage').checked=false}
 $('autoPassage').onchange=()=>{if($('autoPassage').checked)input.value=guess?.value||''}
 $('editor').showModal()
 $('editForm').onsubmit=e=>{
  e.preventDefault()
  const data=new FormData(e.target)
  for(const k of Object.keys(fields))s.meta[k]=data.get(k).trim()
  if($('autoPassage').checked){
   delete s.meta.passage
   delete s.meta.passageMode
  }else if(!s.meta.passage)s.meta.passageMode='manual'
  else delete s.meta.passageMode
  s.labels=labels(data.get('labels'))
  $('editor').close()
  changed()
 }
}
function rangeTools(i,r){
 const {f}=db[i]
 return '<details><summary>Tag excerpts ('+f.ranges.length+')</summary><p>Use row numbers shown beside the source locations.</p><div class=row><label>First <input type=number id=first min=1 max="'+f.rows.length+'" value="'+(r+1)+'"></label><label>Last <input type=number id=last min=1 max="'+f.rows.length+'" value="'+(r+1)+'"></label><input id=labelText placeholder="Tag name" aria-label="Excerpt tag"><button onclick="addRange('+i+')">Tag excerpt</button></div>'+
 f.ranges.map((x,j)=>'<p><button class=link onclick="readAt('+i+','+x.start+')">'+esc(x.tag)+' · rows '+(x.start+1)+'–'+(x.end+1)+'</button> <button onclick="removeRange('+i+','+j+')">Remove</button></p>').join('')+'</details>'
}
function addRange(i){
 const f=db[i].f,start=Number($('first').value)-1,end=Number($('last').value)-1,tag=$('labelText').value.trim()
 if(!tag||tag.includes(',')||![start,end].every(Number.isInteger)||start<0||end<start||end>=f.rows.length)return alert('Enter one tag and a valid range of rows.')
 f.ranges.push({start,end,tag})
 changed()
 readAt(i,start)
}
function removeRange(i,j){
 const [x]=db[i].f.ranges.splice(j,1)
 changed()
 readAt(i,x.start)
}
