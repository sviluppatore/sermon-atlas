// Drafts live outside sermons. Source IDs survive grouping and splitting.
let outlineIndex=0
const drafts=()=>library.outlines||[]
const draft=()=>drafts()[outlineIndex]
function checkOutlines(value,check,identify){
 if(value.outlines===undefined)return
 const sources=new Map(value.sermons.flatMap(s=>s.sources.map(f=>[f.id,f])))
 check(Array.isArray(value.outlines))
 for(const o of value.outlines){
  identify(o)
  check([o.title,o.passage,o.idea].every(x=>typeof x==='string')&&Array.isArray(o.parts)&&o.parts.length)
  for(const p of o.parts){
   check(typeof p.heading==='string'&&typeof p.notes==='string'&&Array.isArray(p.clips))
   for(const c of p.clips){
    const f=sources.get(c.source)
    check(f&&Number.isInteger(c.start)&&Number.isInteger(c.end)&&c.start>=0&&c.end>=c.start&&c.end<f.rows.length)
   }
  }
 }
}
function outlinePart(heading){return {heading,notes:'',clips:[]}}
function newOutline(i){
 const d=db[i]
 let parts=['Introduction','Main point','Application','Conclusion'].map(outlinePart)
 if(d){
  const first=d.rows.findIndex((_,j)=>!d.hidden.has(j))
  if(first<0)return alert('All rows are hidden. Review cleanup or start a blank outline.')
  const markers=[]
  d.cleaned.forEach(([time,text],start)=>{
   if(d.hidden.has(start))return
   const match=text.match(/^\s*(?:#{1,6}\s+(.+)|((?:point (?:one|two|three|\d+)|introduction|conclusion|application|firstly|secondly|thirdly|finally)\b.*))$/i)
   if(match)markers.push({start,heading:(match[1]||match[2]).slice(0,100)})
  })
  if(markers.length){
   if(markers[0].start!==first)markers.unshift({start:first,heading:'Opening'})
   parts=markers.map(({start,heading})=>({...outlinePart(heading),clips:[{source:d.f.id,start,end:start}]}))
  }else if(d.cleaned[first]===d.rows[first])parts[0].clips.push({source:d.f.id,start:first,end:first})
 }
 const list=library.outlines??=[]
 outlineIndex=list.push({id:uid(),title:d?displayTitle(d):'',passage:d?.s.meta.passage||'',idea:'',parts})-1
 mode=8
 saveStructure()
 $('draftTitle').focus()
}
function saveStructure(){
 $('save').disabled=!db.length&&!drafts().length
 persist()
 render()
}
function writeDraft(el){
 const o=draft(),target=el.dataset.part===undefined?o:o.parts[+el.dataset.part]
 target[el.dataset.field]=el.value
 scheduleSave()
 if(el.id==='draftTitle')$('draftSelect').selectedOptions[0].textContent=el.value||'Untitled outline'
}
function movePart(j,step){
 const parts=draft().parts
 if(!step){
  if(parts.length===1||!confirm('Remove this section and its outline citations?'))return
  parts.splice(j,1)
 }else{
  const other=j+step
  if(!parts[other])return
  ;[parts[j],parts[other]]=[parts[other],parts[j]]
 }
 saveStructure()
}
function deleteOutline(){
 if(!confirm('Delete this entire outline? The sources will remain in the library.'))return
 drafts().splice(outlineIndex,1)
 outlineIndex=0
 saveStructure()
}
function clipCard(c,j,n){
 const i=db.findIndex(d=>d.f.id===c.source)
 return '<blockquote>'+esc(quote(db[i].f,c))+'</blockquote>'+citation(i,c.start,c.end)+
  ' <button class=tag onclick="draft().parts['+j+'].clips.splice('+n+',1);saveStructure()">Detach</button>'
}
function outlinePanel(){
 if(!draft())outlineIndex=0
 const o=draft()
 const sources=db.map((d,i)=>'<option value="'+i+'">'+esc(displayTitle(d)+' · '+d.name)+'</option>').join('')
 const buttons='<div class=row><button class=on onclick="newOutline()">＋ New outline</button>'+
 (sources?'<select id=outlineSource aria-label="Source transcript"><option value="">Choose a transcript</option>'+sources+'</select><button onclick="if(outlineSource.value)newOutline(+outlineSource.value);else outlineSource.focus()">Start from transcript</button>':'')+'</div>'
 const help='<p><small>Private drafts · Starting from a transcript uses Markdown headings or spoken section cues. Without cues, the template links to the first row. Review and edit the suggested structure.</small></p>'
 if(!o)return '<article><h2>Sermon outlines</h2>'+buttons+help+'</article>'
 return buttons+help+'<div class=row><select id=draftSelect aria-label="Outline" onchange="outlineIndex=+this.value;render()">'+drafts().map((x,j)=>'<option value="'+j+'" '+(j===outlineIndex?'selected':'')+'>'+esc(x.title||'Untitled outline')+'</option>').join('')+
 '</select><button class=on onclick="preach()">Preach</button><button onclick="exportOutline()">Export Markdown</button><button class=link onclick="deleteOutline()">Delete outline</button></div>'+
 '<div class=plan oninput="writeDraft(event.target)" onchange="if(saveTimer)persist()"><article><label>Title<input id=draftTitle data-field=title value="'+esc(o.title)+'"></label><label>Scripture<input data-field=passage value="'+esc(o.passage)+'"></label><label>Central idea<textarea data-field=idea placeholder="What should listeners take away?">'+esc(o.idea)+'</textarea></label></article>'+
 '<p>Open any transcript and choose <b>Add to outline</b> to attach a quotation to a section.</p>'+
 o.parts.map((p,j)=>'<article><div class=row><b>Section '+(j+1)+'</b><button '+(!j?'disabled':'')+' onclick="movePart('+j+',-1)">Move up</button><button '+(j===o.parts.length-1?'disabled':'')+' onclick="movePart('+j+',1)">Move down</button><button class=link '+(o.parts.length===1?'disabled':'')+' onclick="movePart('+j+',0)">Remove</button></div>'+
 '<input aria-label="Section heading" data-part="'+j+'" data-field=heading value="'+esc(p.heading)+'"><textarea data-part="'+j+'" data-field=notes rows=4 aria-label="Section notes" placeholder="Notes, supporting Scripture, illustrations or application">'+esc(p.notes)+'</textarea>'+
 p.clips.map((c,n)=>clipCard(c,j,n)).join('')+'</article>').join('')+
 '</div><button class=on onclick="draft().parts.push(outlinePart(\'New point\'));saveStructure();document.querySelector(\'.plan article:last-child input\').select()">＋ Add section</button>'
}
function clipTools(i,r,end){
 if(!drafts().length)return ''
 const choices=drafts().map((o,j)=>'<optgroup label="'+esc(o.title||'Untitled outline')+'">'+o.parts.map((p,k)=>'<option value="'+j+':'+k+'" '+(j===outlineIndex&&k===0?'selected':'')+'>'+esc((o.title||'Untitled')+' · '+(k+1)+' '+p.heading)+'</option>').join('')+'</optgroup>').join('')
 return '<details id=clipTools><summary>Add to outline</summary><select id=clipTarget aria-label="Outline section">'+choices+'</select><div class=row><label>First row <input id=clipFrom type=number value="'+(r+1)+'"></label><label>Last row <input id=clipTo type=number value="'+(end+1)+'"></label><button onclick="addClip('+i+')">Attach excerpt</button></div><p id=clipStatus role=status></p></details>'
}
function addClip(i){
 const [j,k]=$('clipTarget').value.split(':').map(Number)
 const start=+$('clipFrom').value-1,end=+$('clipTo').value-1,f=db[i].f
 if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<start||end>=f.rows.length)return alert('Choose valid first and last rows.')
 const clips=drafts()[j].parts[k].clips
 if(!clips.some(c=>c.source===f.id&&c.start===start&&c.end===end))clips.push({source:f.id,start,end})
 persist()
 $('clipStatus').textContent='Attached to '+$('clipTarget').selectedOptions[0].text
 if(mode===8)render()
}
function exportOutline(){
 const o=draft()
 const plain=x=>x.replace(/[\\`*_{}[\]()#+!|~<>]/g,'\\$&')
 const lines=['# '+plain(o.title||'Untitled outline'),plain(o.passage),plain(o.idea)]
 o.parts.forEach((p,j)=>{
  lines.push('## '+(j+1)+'. '+plain(p.heading),plain(p.notes))
  for(const c of p.clips){
   const f=db.find(d=>d.f.id===c.source).f
   lines.push(plain(quote(f,c)).split('\n').map(t=>'> '+t).join('\n'),plain(f.name+' · '+f.rows[c.start][0]+' – '+f.rows[c.end][0]))
  }
 })
 downloadFile('Sermon outline.md',lines.filter(Boolean).join('\n\n')+'\n','text/markdown')
}
