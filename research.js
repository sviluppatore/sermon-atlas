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
 'about also am all some more very just like then what s t re ve ll preached preach preaching say said spoke speak talk talked teach taught taught shared share mentioned mention discuss discussed sermon sermons last latest recently connect connected relate related between find show example examples ever please passage passages scripture text link linked illustration illustrations story stories use used').split(' '))
function terms(text){
 const words=text.toLowerCase().replace(/make peace|restore relationships?|restoring relationships?/g,'reconciliation').match(/[\p{L}\p{N}]+/gu)||[]
 return new Set(words.filter(x=>!ignoreWords.has(x)).map(x=>concepts.get(x)||x))
}
const storyPattern=/\b(i remember|i recall|once upon|years? ago|let me tell|for example|imagine|picture this|reminds me|there was once|when i was|illustration|story about|one day)\b/i
let question='',stories=false,researchResults=null
function researchPanel(){
 return '<h2>Research</h2><p>Ask a question about the filtered sermons. Clear the library search above to search all wording.</p>'+
 '<form class=row onsubmit="event.preventDefault();ask(false)"><input id=question style="flex:1;min-width:180px" aria-label="Research question" placeholder="Where did I connect forgiveness with reconciliation?" value="'+esc(question)+'"><button class=on>Find evidence</button><button type=button onclick="ask(true)">Suggest illustrations</button></form>'+
 '<p><small>Local search uses English word groups and nearby vocabulary. Quotes are transcript rows. Suggested connections require review.</small></p><section id=answers aria-live=polite></section>'
}
function windowsFor(ids){
 const docs=[]
 for(const i of ids)for(const k of groups.get(db[i].s).ids){
  const rows=db[k].rows
  for(let start=0;start<rows.length;){
   let end=start,text=rows[start][1]
   while(end+1<rows.length&&end-start<9&&text.length<420&&text.length+rows[end+1][1].length<750)text+=' '+rows[++end][1]
   docs.push({k,start,end,words:terms(text),story:storyPattern.test(text)})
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
 for(const doc of docs){
  doc.near=related.filter(w=>doc.words.has(w))
  doc.score=doc.hits.length*100+doc.hits.reduce((s,w)=>s+idf(w),0)+doc.near.length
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
    '<blockquote>'+esc(quote(src.f,d))+'</blockquote>'+citation(d.k,d.start,d.end)+
    ' <button class=tag onclick="capture('+d.k+','+d.start+','+d.end+')">'+(stories?'Save as illustration':'Bookmark excerpt')+'</button></article>'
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
