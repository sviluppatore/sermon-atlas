// Preserve row numbers for annotations and citations. Cleanup is a view over the source.
function blocks(indices){
 const result=[]
 for(const j of [...indices].sort((a,b)=>a-b)){
  const last=result.at(-1)
  if(last&&last[1]+1===j)last[1]=j
  else result.push([j,j])
 }
 return result
}
// Timed Markdown often has several speakers and music in a single paragraph.
// Keep original row identities even when a transition falls inside one.
function timedService(rows){
 const heading=/^###\s+\[\d+:\d\d(?::\d\d)?\s*[-–—]\s*\d+:\d\d(?::\d\d)?\]\s*$/
 const title=rows.findIndex(([,t])=>/^##\s+Full Transcription\s*$/i.test(t))
 if(title<0||!rows.slice(title+1).some(([,t])=>heading.test(t)))return
 const hidden=new Set(),review=new Set(),cuts=[],speech=[]
 for(const [j,[,t]] of rows.entries()){
  if(j<=title||heading.test(t)||/^(?:thank you[.! ,]*){2,}$/i.test(t.trim()))hidden.add(j)
  else speech.push(j)
 }
 if(!speech.length)return {hidden:new Set(),review:new Set(),cuts}
 const opening=/\b(?:would you join me in [^.!?]{1,65}in your bibles|(?:\w+ chapter \d+ in your bibles)|bibles this morning[, .]+(?:\d )?\w+ chapter \d+|(?:open|turn in|take) your bibles? (?:with me )?to |(?:you are ready to be |you can be )?dismissed (?:to|for) children['’]s church|i want to preface this message|hasn['’]t the music been|look out (?:tonight|this morning) and see the number|we['’]re grateful for [^.!?]{1,100}this point in the service)\b/i
 let first=-1
 for(const j of speech.slice(0,Math.ceil(speech.length*.68))){
  const t=rows[j][1],m=opening.exec(t)
  if(!m)continue
  first=j
  let a=m.index
  if(/dismissed/i.test(m[0]))a+=m[0].length+(t.slice(a+m[0].length).match(/^[.! ]*(?:amen[.! ]*)?/i)?.[0].length||0)
  if(/preface/i.test(m[0]))a=0
  if(!t.slice(a).trim()){hidden.add(j);first=speech[speech.indexOf(j)+1]??-1}
  else if(a)cuts.push([j,a,t.length])
  break
 }
 if(first<0){
  speech.forEach(j=>review.add(j))
  return {hidden,review,cuts}
 }
 for(const j of speech)if(j<first)hidden.add(j)
 const body=speech.filter(j=>j>=first)
 review.add(first)
 for(const j of body.slice(Math.max(1,Math.floor(body.length*.45)))){
  const t=rows[j][1]
  if(cuts.some(c=>c[0]===j))continue
  const song=t.search(/\blet['’]s (?:stand and )?sing\b/i)
  const next=body[body.indexOf(j)+1]
  const resume=next===undefined?-1:rows[next][1].search(/\b(?:chapter \d+ for (?:just )?a few moments|as we prepare our hearts (?:for|to)|open your bibles)\b/i)
  if(song>60&&resume>=0){
   cuts.push([j,0,song])
   if(resume)cuts.push([next,resume,rows[next][1].length])
   review.add(j);review.add(next)
   continue
  }
  const invitation=t.search(/\b(?:there['’]s no better time|if you['’]re here today|if you have never trusted)\b/i)
  const meeting=t.search(/\b(?:we have a business meeting|just (?:a few|two) announcements)\b/i)
  if(invitation>0&&meeting>invitation&&/(\b\w+ \w+ \w+ \w+\b).+\1/i.test(t.slice(0,invitation))){
   cuts.push([j,invitation,meeting])
   review.add(j)
   for(const k of body)if(k>j)hidden.add(k)
   break
  }
  const end=/\b(?:let['’]s stand as we close|(?:so )?worship team[,.]? (?:you come|let['’]s stand as we close)|let['’]s (?:stand and )?sing\b|(?:and if you want to )?(?:go ahead and )?stand up and begin to spread out|(?:i['’]m )?trading my (?:sorrows|shame)|great is thy faithfulness|grace that exceeds|the timeless theme|(?:jesus )?loves me, this i know)\b/i.exec(t)
  if(!end)continue
  // A refrain quoted in a message is insufficient on its own.
  if(!/^(?:let|(?:so )?worship team|and if|go ahead|stand up)/i.test(end[0])&&
     !/(\b(?:yes,? lord|great is thy faithfulness|grace, grace|no more pain|loves me, this i know)\b)[\s\S]*\1/i.test(t))continue
  const b=t.slice(0,end.index).trimEnd().length
  if(b>60&&!/^(?:i['’]m )?(?:training|trading) my /i.test(t)){cuts.push([j,0,b]);review.add(j)}
  else hidden.add(j)
  for(const k of body)if(k>j)hidden.add(k)
  break
 }
 review.add(body.filter(j=>!hidden.has(j)).at(-1))
 return {hidden,review,cuts}
}

function detectService(rows){
 const timed=timedService(rows)
 if(timed)return timed
 const hidden=new Set(),review=new Set(),seen=new Map()
 const norm=rows.map(([,t])=>t.toLowerCase().trim().replace(/^[#*>\s]+/,'').replace(/[\[\]()_*]/g,'').trim())
 let start=-1,explicit=false,musicalNote=-1
 function mark(a,b){for(let n=a;n<=b;n++)hidden.add(n)}
 for(let j=0;j<rows.length;j++){
  const line=norm[j]
  const musicalTitle=/^(?:song|hymn|opening hymn|closing hymn|worship song|praise and worship|chorus|refrain|singing|lyrics|congregational singing)(?:\s*[:–-].*|\s+\d+)?$/i.test(line)
  const heading=/^(worship|praise|verse \d+|bridge|pre-chorus|outro)$/.test(line)&&/^\s*(?:#|\[|\()/.test(rows[j][1])
  const music=/^(?:music|instrumental|musical interlude|worship music|music playing|music continues|soft music)[.:… ]*$/.test(line)
  const song=heading||musicalTitle
  const intro=/\b(?:please (?:stand and )?sing|let['’]?s (?:stand and )?sing|sing (?:along )?with (?:us|me)|join (?:us|me) in singing|our (?:next|opening|closing) (?:song|hymn))\b/.test(line)
  const close=/^(?:end (?:of )?(?:music|singing|song|hymn|worship)|music (?:ends|stops|fades(?: out)?)|applause)[.! ]*$/.test(line)
  const speech=/^(?:(?:sermon|message|preaching|scripture reading|announcements|benediction|prayer|pastor)(?:$|\s*[:–-]|\s+by\b)|(?:good (?:morning|evening)|(?:you may|please) be seated|let us pray|let['’]?s pray|thank you|today['’]s (?:message|sermon|text))\b)/.test(line)||
   /\b(?:open|turn in|take|grab) (?:up )?(?:your |our |a )?bibles?\b/.test(line)
  const sermonHeading=/^(?:sermon|message)(?:$|\s*[:–-])/.test(line)
  if(speech)musicalNote=-1
  if(/^[♪♫♬]+$/.test(line)){
   if(musicalNote>=0&&j-musicalNote<=60){
    mark(musicalNote,j)
    musicalNote=-1
   }else musicalNote=j
  }
  if(start>=0&&(close||speech||song||intro)){
   // A standalone [Music] or singing invitation can precede spoken words.
   // Only extend weak signals when there is supporting evidence.
   const lines=norm.slice(start+1,j)
   const lyrics=lines.filter(t=>t&&t.split(/\s+/).length<=13&&!/[.!?]$/.test(t))
   if(lines.length<=60&&(explicit||sermonHeading||(close&&lines.length<=12)||((intro||lyrics.length>=3)&&lyrics.length>=lines.length*.75&&
    (new Set(lyrics).size<lyrics.length||lyrics.some(t=>/[♪♫]/.test(t))))))mark(start,j-1)
   else if(lines.length&&lines.length<=60)for(let k=start+1;k<j;k++)review.add(k)
   start=-1
  }
  if(music&&start>=0&&j-start>2&&j-start<=60){
   const section=norm.slice(start+1,j)
   const short=section.filter(t=>t.split(/\s+/).length<=14)
   if(short.length===section.length&&new Set(short).size<short.length)mark(start,j)
   else for(let n=start+1;n<j;n++)review.add(n)
   start=-1
  }
  if(song||music||intro){
   if(start<0||song){start=j;explicit=song}
   if(!intro)hidden.add(j)
  }
  if(close||/^[♪♫♬]|[♪♫♬]$/.test(line))hidden.add(j)
  // Two repeated short lines make a possible chorus, never proof by themselves.
  if(j&&[norm[j-1],line].every(t=>t.length>=6&&t.split(/\s+/).length<=14)){
   const pair=norm[j-1]+'\n'+line
   if(seen.has(pair)&&j-seen.get(pair)>1){
    for(const k of [seen.get(pair),j]){review.add(k-1);review.add(k)}
   }else seen.set(pair,j)
  }
 }
 // Treat explicitly labeled sermon sections as boundaries in a service transcript.
 const sermons=norm.flatMap((line,j)=>/^(?:sermon|message)(?:$|\s*[:–-])/.test(line)?[j]:[])
 if(sermons.length===1){
  const first=sermons[0]
  if(norm.slice(0,first).some(t=>/^(?:welcome|announcements|worship|music|song|hymn|singing|opening prayer)\b/.test(t)))mark(0,first-1)
  const end=norm.findIndex((t,j)=>j>first&&/^(?:end of sermon|closing (?:song|hymn|worship)|benediction|announcements)(?:$|\s*[:–-])/.test(t))
  if(end>first)mark(end,rows.length-1)
 }
 if(start>=0&&explicit&&rows.length-start<=60){
  for(let n=start+1;n<rows.length;n++)review.add(n)
 }
 for(const j of hidden)review.delete(j)
 return {hidden,review}
}
function cleanIndex(f){
 const detected=detectService(f.rows)
 let hidden=detected.hidden
 if(f.excluded!==undefined){
  hidden=new Set()
  for(const [a,b] of f.excluded)for(let j=a;j<=b;j++)hidden.add(j)
 }
 const review=new Set([...detected.review].filter(j=>!hidden.has(j)))
 const cuts=f.excluded===undefined?(detected.cuts||[]):(f.cuts||[])
 const cleaned=f.rows.slice()
 for(const [j,a,b] of cuts)cleaned[j]=[f.rows[j][0],f.rows[j][1].slice(a,b)]
 return {...index([f.name,cleaned],hidden),rows:f.rows,cleaned,cuts,hidden,review}
}
function cleanupPanel(ids){
 const sources=ids.flatMap(i=>groups.get(db[i].s).ids)
 const affected=sources.filter(i=>db[i].hidden.size||db[i].review.size||db[i].f.excluded)
 const total=sources.reduce((n,i)=>n+db[i].hidden.size,0)
 return '<h2>Transcript cleanup</h2><p>Automatic cleanup runs on existing and new sources. Timed Markdown uses spoken transitions to estimate sermon boundaries. Check the opening and closing paragraphs for missed words or songs. Uncertain sections remain searchable until you decide.</p><p><b>'+total+' rows hidden · '+affected.length+' sources to inspect</b> within the current filters. Changes are private. Original rows remain in backups and shared transcripts.</p>'+
 '<label>Review a source <select id=cleanChoice onchange="if(this.value)reviewSource(+this.value)"><option value="">Choose a transcript</option>'+sources.map(i=>'<option value="'+i+'">'+description(i)+'</option>').join('')+'</select></label>'+
 affected.slice(0,limit).map(i=>'<article><h3>'+esc(displayTitle(db[i]))+'</h3><p>'+description(i)+'</p>'+cleanButton(i)+'</article>').join('')+
 (affected.length>limit?'<button onclick="limit+=30;render(true)">Show more</button>':'')
}
function cleanButton(i){
 const d=db[i]
 return '<button class=tag onclick="reviewSource('+i+')">Cleanup · '+d.hidden.size+' hidden · '+d.review.size+' to review</button>'
}
function cleanedText(i){
 const d=db[i]
 const text=d.cleaned.filter((_,j)=>!d.hidden.has(j)).map(row=>row[1]).join('\n')
 downloadFile(d.name.split('/').pop().replace(supported,'')+' - sermon.txt',text,'text/plain')
}
function reviewSource(i){
 const d=db[i]
 function sections(indices,hide){
  return blocks(indices).map(([a,b])=>'<article><small>Rows '+(a+1)+'–'+(b+1)+' · '+d.rows[a][0]+' – '+d.rows[b][0]+'</small><blockquote>'+esc(quote(d.f,{start:a,end:b}))+'</blockquote><button onclick="changeClean('+i+',\''+(hide?'hide':'restore')+'\','+a+','+b+')">'+(hide?'Hide these rows':'Restore these rows')+'</button></article>').join('')
 }
 $('cleanBody').innerHTML='<h2>'+esc(d.name)+'</h2><p>'+(d.f.excluded?'Manual selection':'Automatic cleanup')+' · '+d.hidden.size+' hidden of '+d.rows.length+' rows. All edits preserve original line numbers and timestamps.</p>'+
 '<div class=row><button onclick="changeClean('+i+',\'auto\')">Reset to automatic</button><button onclick="changeClean('+i+',\'all\')">Keep everything</button><button onclick="cleanedText('+i+')">Download cleaned TXT</button></div>'+
 '<h3>Adjust a paragraph</h3><p>Enter its original row number and copy the first or last words to keep. Leave either phrase blank to keep that end intact.</p><div class=row><label>Row <input type=number min=1 id=trimRow></label><label>Start with <input id=trimFrom></label><label>End with <input id=trimTo></label><button onclick="trimParagraph('+i+')">Apply to original row</button></div>'+
 d.cuts.filter(([j])=>!d.hidden.has(j)).map(([j])=>'<article><b>Kept from row '+(j+1)+'</b><blockquote>'+esc(d.cleaned[j][1])+'</blockquote><details><summary>Compare original</summary>'+esc(d.rows[j][1])+'</details><button onclick="trimParagraph('+i+','+j+')">Restore entire paragraph</button></article>').join('')+
 '<h3>Choose rows</h3><div class=row><label>First <input id=cutA type=number min=1 value=1></label><label>Last <input id=cutB type=number min=1 value="'+d.rows.length+'"></label><button onclick="changeClean('+i+',\'only\')">Keep only this range</button><button onclick="changeClean('+i+',\'hide\')">Hide range</button><button onclick="changeClean('+i+',\'restore\')">Restore range</button></div>'+
 '<details><summary>Inspect original rows and choose boundaries</summary>'+d.rows.map(([loc,t],j)=>'<p><small>#'+(j+1)+' · '+loc+(d.hidden.has(j)?' · Hidden':'')+'</small> '+esc(t)+' <button class=tag onclick="cutA.value='+(j+1)+'">Start here</button><button class=tag onclick="cutB.value='+(j+1)+'">End here</button></p>').join('')+'</details>'+
 '<h3>Review suggestions · still included</h3>'+ (sections(d.review,true)||'None')+
 '<h3>Hidden rows</h3>'+(sections(d.hidden,false)||'None')
 $('cleaner').showModal()
 $('cleaner').scrollTop=0
}
function trimParagraph(i,restore){
 const d=db[i],j=restore??(+$('trimRow').value-1)
 if(!d.rows[j])return alert('Choose an original row number.')
 const t=d.rows[j][1],from=restore===undefined?$('trimFrom').value.trim():'',to=restore===undefined?$('trimTo').value.trim():''
 const a=t.indexOf(from),end=t.lastIndexOf(to),b=end+to.length
 if(a<0||end<a||!t.slice(a,b).trim())return alert('Copy exact words in order from the original paragraph.')
 const cuts=d.cuts.filter(c=>c[0]!==j)
 if(a||b<t.length)cuts.push([j,a,b])
 d.f.cuts=cuts
 d.f.excluded=blocks([...d.hidden].filter(k=>k!==j))
 changed()
 reviewSource(i)
}
function changeClean(i,action,a=+$('cutA').value-1,b=+$('cutB').value-1){
 const d=db[i],hidden=new Set(d.hidden)
 if(action==='auto'){delete d.f.excluded;delete d.f.cuts}
 else{
  if(action==='all')hidden.clear()
  else{
   if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<a||b>=d.rows.length)return alert('Choose a valid range of rows.')
   if(action==='only'){
    hidden.clear()
    for(let j=0;j<d.rows.length;j++)if(j<a||j>b)hidden.add(j)
   }else for(let j=a;j<=b;j++)action==='hide'?hidden.add(j):hidden.delete(j)
  }
  d.f.excluded=blocks(hidden)
  d.f.cuts=action==='all'||action==='only'?[]:d.cuts.filter(([j])=>action!=='restore'||j<a||j>b)
 }
 changed()
 reviewSource(i)
}

function prepareCopy(i){
 const d=db[i],box=$('publicText')
 box.value=d.cleaned.filter((_,j)=>!d.hidden.has(j)).map(row=>row[1]).join('\n')
 $('downloadText').onclick=()=>{
  if(!box.value.trim())return alert('There is no sermon text to share.')
  downloadFile('Sermon.txt',box.value,'text/plain')
  $('handout').close()
 }
 $('handout').onclose=()=>{box.value=''}
 $('handout').showModal()
}
