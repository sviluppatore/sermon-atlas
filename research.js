// Offline extractive retrieval. A concept lexicon handles short collections.
// Corpus context vectors suggest related passages without asserting a match.
const conceptSets=[
 'forgive forgiveness forgiving forgave forgiven pardon pardoned pardoning',
 'reconciliation reconcile reconciled reconciling peacemaking peacemaker',
 'mercy merciful compassion compassionate',
 'grace gracious unmerited','faith faithful faithfulness believing belief trust trusting',
 'love loves loved loving charity','suffer suffers suffering suffered hardship hardships trials affliction',
 'prayer prayers pray praying prayed prays','fear fearful worry worrying anxiety anxious',
 'grief grieving grieve mourn mourning sorrow','hope hopeful hoping',
 'joy joyful rejoice rejoicing','giving generosity generous give gave',
 'marriage married spouse spouses marital','repent repentant repentance repented',
 'baptism baptize baptised baptized','resurrection risen resurrected',
 'redemption redeem redeemed','salvation saved saving','discipleship disciple disciples',
 'humble humility humbling','peace peaceful','justice justly','psalm psalms',
 'worship worshipping worshiping','child children kids','family families'
]
const concepts=new Map()
for(const set of conceptSets)for(const word of set.split(' '))concepts.set(word,set.split(' ')[0])
const ignoreWords=new Set(('a an and any are as at be been being but by can could did do does for from had has have he her here him his how i if in into is it its me my not of on or our she so than that the their them there these they this those through to us was we were what when where which who why will with would you your '+
 'about also am all some more very just like then what s t re ve ll preached preach preaching say said spoke speak talk talked teach taught taught shared share mentioned mention discuss discussed sermon sermons last latest recently connect connected relate related between find show example examples ever please passage passages scripture text link linked illustration illustrations story stories use used talked teaching talking connection connections discussing saying said tell tells taught previously sermon preached referenced reference recently focus focused explain explained address addressed').split(' '))
function terms(text){
 const words=text.toLowerCase().replace(/make peace|restore relationships?|restoring relationships?/g,'reconciliation').match(/[\p{L}\p{N}]+/gu)||[]
 return new Set(words.filter(x=>!ignoreWords.has(x)).map(x=>concepts.get(x)||x))
}
const storyPattern=/\b(i remember|i recall|once upon|years? ago|let me tell|for example|imagine|picture this|reminds me|there was once|when i was|illustration|story about|one day)\b/i
let question='',stories=false,researchResults=null
function researchPanel(){
 return '<h2>Research</h2><p>Ask a question about the filtered sermons. Clear the library search above to search all wording.</p>'+
 '<form class=row onsubmit="event.preventDefault();ask(false)"><input id=question style="flex:1;min-width:180px" aria-label="Research question" placeholder="Where did I connect forgiveness with reconciliation?" value="'+esc(question)+'"><button class=on>Find evidence</button><button type=button onclick="ask(true)">Suggest illustrations</button></form>'+
 '<p><small>Local search uses English word groups and nearby vocabulary. Quotes are transcript rows. Suggested connections require review.</small></p><div id=reviewStats>'+reviewSummary()+'</div><section id=answers aria-live=polite></section>'
}
function windowsFor(ids){
 const docs=[]
 for(const i of ids)for(const k of groups.get(db[i].s).ids){
  const rows=db[k].cleaned
  for(let start=0;start<rows.length;){
   if(db[k].hidden.has(start)){start++;continue}
   let end=start,text=rows[start][1]
   // Some TXT files contain a whole sermon on one line. Preserve the row
   // citation but restrict matches to overlapping local windows.
   if(text.length>750){
    for(let pos=0;pos<text.length;pos+=420){
     const excerpt=text.slice(pos,pos+650)
     docs.push({k,start,end,excerpt,words:terms(excerpt),story:storyPattern.test(excerpt)})
     if(pos+650>=text.length)break
    }
    start++
    continue
   }
   while(end+1<rows.length&&!db[k].hidden.has(end+1)&&end-start<9&&text.length<420&&text.length+rows[end+1][1].length<750)text+=' '+rows[++end][1]
   docs.push({k,start,end,excerpt:rows.slice(start,end+1).map(x=>x[1]).join('\n'),words:terms(text),story:storyPattern.test(text)})
   start+=Math.max(1,Math.ceil((end-start+1)*0.6))
  }
 }
 return docs
}
function ask(illustrations){
 question=$('question').value.trim()
 stories=illustrations
 const query=terms(question)
 const root=$('answers')
 if(!query.size&&!stories){
  root.textContent='Include a subject such as forgiveness, humility or Philippians.'
  return
 }
 const ids=refine(results($('q').value.trim().toLowerCase(),$('filter').value,$('custom').value))
 const docs=windowsFor(ids)
 const frequency=new Map(),context=new Map()
 // Average context of windows containing query concepts. Suppress common terms.
 for(const doc of docs){
  doc.hits=[...query].filter(w=>doc.words.has(w))
  for(const word of doc.words){
   frequency.set(word,(frequency.get(word)||0)+1)
   if(doc.hits.length&&!query.has(word))context.set(word,(context.get(word)||0)+doc.hits.length)
  }
 }
 const idf=w=>Math.log((docs.length+1)/((frequency.get(w)||0)+1))+1
 const related=[...context].filter(([w,n])=>n>=2&&frequency.get(w)<docs.length*.6&&w.length>3)
  .map(([w,n])=>[w,n*idf(w)]).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([w])=>w)
 const contextNorm=Math.sqrt(related.reduce((sum,w)=>sum+(context.get(w)*idf(w))**2,0))||1
 for(const doc of docs){
  doc.near=related.filter(w=>doc.words.has(w))
  // Cosine similarity to a sparse context vector learned from this collection.
  const norm=Math.sqrt([...doc.words].reduce((sum,w)=>sum+idf(w)**2,0))
  const overlap=doc.near.reduce((sum,w)=>sum+context.get(w)*idf(w)**2,0)
  doc.score=overlap/contextNorm/(norm||1)+doc.hits.length/(norm||1)
 }
 const recent=/\b(last|latest|recent|recently|when)\b/i.test(question)
 const dated=doc=>db[doc.k].s.meta.date||''
 const candidates=docs.filter(d=>(!stories||d.story)&&(!query.size||d.hits.length||d.near.length>=2))
 candidates.sort((a,b)=>b.hits.length-a.hits.length||(recent?dated(b).localeCompare(dated(a)):0)||b.score-a.score||a.start-b.start)
 const kept=new Map(),full=[],partial=[]
 for(const d of candidates){
  const s=db[d.k].s
  if(kept.has(s))continue
  kept.set(s,d)
  ;(d.hits.length===query.size?full:partial).push(d)
 }
 researchResults={full,partial,related,recent,query}
 showAnswers(10)
}
function showAnswers(max){
 researchResults.displayed=[]
 const {full,partial,related,recent,query}=researchResults
 const first=full[0],date=first&&db[first.k].s.meta.date
 const summary=!first?'Insufficient evidence. No excerpt matched all requested concepts'+(stories?' with a story cue':'')+'.':
 stories?full.length+' possible illustrations. Check each excerpt before saving.':
 'Search summary · '+full.length+(full.length===1?' sermon contains':' sermons contain')+' all requested concepts in one excerpt.'+
 (recent?(date?' Latest dated match · '+displayTitle(db[first.k])+' ('+date+').':' Matching sermons are undated.'):'')+
 ' Shared wording alone cannot establish what the preacher concluded.'
 let html='<article><h3>'+esc(summary)+'</h3><small>Concepts · '+esc([...query].join(', ')||'story cues')+'</small></article>'
 if(related.length)html+='<p>Related vocabulary · '+related.map((w,j)=>'<button class=tag onclick="followIdea('+j+')">'+esc(w)+'</button>').join('')+'</p>'
 for(const list of [full,partial]){
  if(!list.length)continue
  html+='<h3>'+(list===full?(stories?'Suggested illustrations':'Source excerpts'):'Related leads · incomplete evidence')+'</h3>'
  for(const d of list.slice(0,max)){
   const src=db[d.k]
   html+='<article><small>'+esc(src.s.meta.date||'Undated')+'</small><h3>'+esc(displayTitle(src))+'</h3><small>'+esc(d.hits.length?'Matched · '+d.hits.join(', '):d.near.length?'Related words · '+d.near.join(', '):'Story cue')+'</small>'+
    '<blockquote>'+esc(d.excerpt)+'</blockquote>'+citation(d.k,d.start,d.end)+
    ' <button class=tag onclick="capture('+d.k+','+d.start+','+d.end+')">'+(stories?'Save as illustration':'Bookmark excerpt')+'</button>'+reviewControl(d)+'</article>'
  }
 }
 if(Math.max(full.length,partial.length)>max)html+='<button onclick="showAnswers('+(max+10)+')">Show more</button>'
 $('answers').innerHTML=html
}
function followIdea(j){
 $('question').value=researchResults.related[j]
 ask(false)
}
function capture(k,start,end){
 readAt(k,start,end)
 $('writing').open=true
 $('entryEnd').value=end+1
 $('kind').value=stories?'Illustration':'Bookmark'
 $('memo').focus()
}

// Review judgments travel only with the private library and explicit review export.
const judgments=['Unrated','Supports the question','Related only','Incorrect citation']
function reviewList(){
 return db.flatMap(({f})=>(f.reviews||[]).map(r=>({...r,source:f.name,sourceId:f.id,from:f.rows[r.start][0],through:f.rows[r.end][0]})))
}
function reviewSummary(){
 const list=reviewList(),count=list.filter(x=>x.rating===1).length
 return list.length?'<p>Reviewed across this library · '+count+' of '+list.length+' marked supportive ('+Math.round(100*count/list.length)+'%). This measures only rated results. <button class=link onclick="exportReviews()">Export private reviews</button></p>':''
}
function exportReviews(){
 downloadFile('Private citation reviews.json',JSON.stringify(reviewList(),null,2),'application/json')
}
function sameReview(r,d){
 return r.start===d.start&&r.end===d.end&&r.question===question&&r.stories===stories&&r.excerpt===d.excerpt
}
function reviewControl(d){
 const existing=db[d.k].f.reviews?.find(r=>sameReview(r,d))
 const n=researchResults.displayed.push(d)-1
 return '<p><label>Review citation <select onchange="rate('+n+',Number(this.value))">'+judgments.map((label,j)=>'<option value="'+j+'" '+(existing?.rating===j?'selected':'')+'>'+label+'</option>').join('')+'</select></label></p>'
}
function rate(n,rating){
 const d=researchResults.displayed[n],f=db[d.k].f
 f.reviews=(f.reviews||[]).filter(r=>!sameReview(r,d))
 if(rating)f.reviews.push({question,stories,rating,start:d.start,end:d.end,excerpt:d.excerpt})
 persist()
 $('reviewStats').innerHTML=reviewSummary()
}
