const kinds=['Note','Bookmark','Illustration']
let shelf='All'
function checkAnnotations(f,check){
 if(f.reviews!==undefined)check(Array.isArray(f.reviews)&&f.reviews.every(r=>
  r&&typeof r.question==='string'&&typeof r.stories==='boolean'&&[1,2,3].includes(r.rating)&&
  Number.isInteger(r.start)&&Number.isInteger(r.end)&&r.start>=0&&r.end>=r.start&&r.end<f.rows.length&&
  typeof r.excerpt==='string'&&r.excerpt.length>0&&quote(f,r).includes(r.excerpt)))
 if(f.annotations===undefined)return
 check(Array.isArray(f.annotations)&&f.annotations.every(a=>a&&kinds.includes(a.kind)&&typeof a.note==='string'&&Number.isInteger(a.start)&&Number.isInteger(a.end)&&a.start>=0&&a.end>=a.start&&a.end<f.rows.length))
}
function quote(f,a){return f.rows.slice(a.start,a.end+1).map(row=>row[1]).join('\n')}
function notebookTools(i,r){
 const entries=db[i].f.annotations||[]
 return '<details id=writing><summary>Private notes, bookmarks and illustrations ('+entries.length+')</summary><form id=entryForm onsubmit="saveEntry(event,'+i+')"><div class=row><select aria-label="Entry type" id=kind>'+kinds.map(k=>'<option>'+k+'</option>').join('')+'</select>'+
 ['Start','End'].map(k=>'<label>'+k+' row <input type=number required min=1 max="'+db[i].rows.length+'" id="entry'+k+'" value="'+(r+1)+'"></label>').join('')+
 '</div><textarea id=memo placeholder="Private note or illustration title" aria-label="Private text"></textarea><button class=on>Save entry</button></form>'+
 entries.map((a,j)=>'<p>'+esc(a.kind+' · rows '+(a.start+1)+'–'+(a.end+1)+' · '+a.note)+' <button onclick="editEntry('+i+','+j+')">Edit</button> <button onclick="deleteEntry('+i+','+j+')">Delete</button></p>').join('')+'</details>'
}
function editEntry(i,j){
 const a=db[i].f.annotations[j]
 $('entryForm').dataset.edit=j
 $('kind').value=a.kind
 $('entryStart').value=a.start+1
 $('entryEnd').value=a.end+1
 $('memo').value=a.note
 $('memo').focus()
}
function saveEntry(e,i){
 e.preventDefault()
 const a={kind:$('kind').value,start:+$('entryStart').value-1,end:+$('entryEnd').value-1,note:$('memo').value}
 if(a.end<a.start)return alert('End row must be at or after start.')
 const entries=db[i].f.annotations??=[]
 entries[e.target.dataset.edit??entries.length]=a
 changed()
 readAt(i,a.start,a.end)
 $('writing').open=true
}
function deleteEntry(i,j){
 if(!confirm('Delete this private entry?'))return
 const [a]=db[i].f.annotations.splice(j,1)
 changed()
 readAt(i,a.start)
}
function notebook(ids){
 let cards=[]
 for(const i of ids)for(const k of groups.get(db[i].s).ids){
  const d=db[k]
  for(const a of d.f.annotations||[]){
   if(shelf!=='All'&&shelf!==a.kind)continue
   cards.push('<article><small>'+a.kind+' · '+esc(displayTitle(d))+'</small><h3>'+esc(a.note||a.kind)+'</h3><blockquote>'+esc(quote(d.f,a))+'</blockquote>'+citation(k,a.start,a.end)+'</article>')
  }
 }
 return '<h2>Private notebook</h2><div class=row>'+['All',...kinds].map((k,j)=>'<button class="'+(k===shelf?'on':'')+'" onclick="shelf='+ (j?'kinds['+(j-1)+']':"\'All\'")+';render()">'+k+'</button>').join('')+'</div><p>'+cards.length+' entries in matching sermons. Add or edit entries inside a transcript.</p>'+cards.slice(0,limit).join('')+(cards.length>limit?'<button onclick="limit+=30;render(true)">Show more</button>':'')
}
function citation(i,r,end=r){
 const d=db[i]
 return '<button class=link onclick="readAt('+i+','+r+','+end+')">'+esc(d.name+' · '+d.rows[r][0]+(end===r?'':' – '+d.rows[end][0]))+' ↗</button>'
}
function shareCopy(){
 if(!confirm('Export JSON with full transcript rows, filenames and sermon metadata? Private entries, tags and original text files will be omitted. Review transcript content before sharing.'))return
 const shared={version:1,sermons:library.sermons.map(s=>({
  id:s.id,meta:s.meta,labels:[],sources:s.sources.map(({id,name,rows})=>({id,name,rows,ranges:[]}))
 }))}
 downloadFile('Sermon Atlas shared.json',JSON.stringify(shared),'application/json')
}
