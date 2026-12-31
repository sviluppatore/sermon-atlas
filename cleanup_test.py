from playwright.sync_api import sync_playwright
import json
with sync_playwright() as pw:
    page=pw.chromium.launch(executable_path='/usr/bin/chromium').new_page()
    page.set_default_timeout(4000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.fulfill(path='SermonAtlas.html',content_type='text/html'))
    page.goto('http://localhost/test')
    page.wait_for_selector('#welcome')
    page.evaluate("""()=>{
     const make=(name,text)=>source(name+'.txt',parse(name+'.txt',text))
     const a=sermon(make('Tagged','Welcome\\n[Music]\\nPsalm 99 song lyric\\n[Sermon]\\nThe gospel gives us hope.\\n[Benediction]\\nClosing words'))
     a.labels=['Romans 8']
     const b=sermon(make('Combined','Romans 8:1 and Romans 8:2'))
     b.meta.passage='Romans 8:1'
     b.labels=['ROMANS 8']
     b.sources.push(make('Duplicate','Romans 8'))
     const c=sermon(make('Excerpt','An opening line\\nA note on assurance.'))
     c.sources[0].ranges=[{tag:'Romans 8:3',start:1,end:1}]
     library.sermons=[a,b,c]
     changed()
    }""")
    page.click('#tabs button:text("Coverage")')
    def count(book,n):
        assert page.locator('.heat button',has_text=book).first.text_content()==book+' '+str(n)
    count('Romans',3)
    count('Psalm',0)
    page.click('.heat button:text("Romans")')
    count('Romans 8',3)
    page.click('.heat button:text("Romans 8")')
    page.click('#out button:text("Excerpt")')
    assert 'Line 2' in page.inner_text('#cue .focus')
    page.click('#close')
    for button,n in [('Primary passages',1),('Scripture tags',3),('Detected mentions',1),('All references',3)]:
        page.click(f'#out button:text("{button}")')
        count('Romans 8',n)
    page.click('#tabs button:text("Library")')
    page.fill('#q','song lyric')
    assert page.locator('#out article').count()==0
    page.fill('#q','gospel')
    page.click('article .link')
    assert 'Line 5' in page.inner_text('#cue .focus') and 'song lyric' not in page.inner_text('#cue')
    page.click('text=Show original')
    assert 'song lyric' in page.inner_text('#cue')
    page.click('#close')
    assert page.evaluate("windowsFor([0]).every(x=>!x.excerpt.includes('lyric'))")
    page.click('#moreTools')
    page.click('#tabs button:text("Cleanup")')
    page.click('#out article button')
    page.click('text=Keep everything')
    page.fill('#cutA','5')
    page.fill('#cutB','5')
    page.click('text=Keep only this range')
    with page.expect_download() as artifact:page.click('text=Download cleaned TXT')
    assert artifact.value.path().read_text()=='The gospel gives us hope.'
    page.click('#cleaner button:text("Done")')
    page.wait_for_function('!unsaved')
    page.reload()
    page.wait_for_selector('article .link')
    assert page.evaluate('db[0].body.trim()')=='The gospel gives us hope.'
    assert page.evaluate('db[0].rows.length')==7
    assert page.evaluate('JSON.stringify(validate(combine(...Object.values(separateLibrary()))).sermons[0].sources[0].excluded)')=='[[0,3],[5,6]]'
    assert page.evaluate("""()=>{
     const t=detectService(['Read this again','We all need grace','Read this again','We all need grace'].map(x=>['',x]))
     return !t.hidden.size&&t.review.size===4
    }""")
    assert page.evaluate("""()=>{
     const d=cleanIndex(source('Song.vtt',parse('Song.vtt','WEBVTT\\n\\n00:00:01.000 --> 00:00:04.000\\n♪ Romans 8 ♪\\n\\n00:00:05.000 --> 00:00:07.000\\nJohn 3:16')))
     return d.hidden.has(0)&&!d.tags.has('Romans 8')&&rowAt(d,d.tags.get('John 3'))===1
    }""")
    assert not errors,errors
    print('Coverage, cleanup, review, references and persistence passed')
    page.evaluate("""()=>{
      const text=['# Session','## Full Transcription','### [00:00 – 05:00]',
       'Psalm 123 lyrics. Open your Bibles to Romans chapter number 8 and verse 15. A sermon.',
       '### [05:00 – 10:00]',
       'We finish with a prayer for the whole community and all our neighbors today. Let’s stand as we close. Psalm 99']
      library.sermons=[sermon(source('service.md',parse('service.md',text.join('\\n'))))]
      changed()
      reviewSource(0)
    }""")
    assert page.evaluate("db[0].tags.has('Romans 8:15') && !db[0].body.includes('Psalm') && db[0].cuts.length===2")
    page.fill('#trimRow','4')
    page.fill('#trimFrom','Romans')
    page.fill('#trimTo','15.')
    page.click('text=Apply to original row')
    assert page.evaluate("""()=>{
      const {archive,personal}=separateLibrary()
      const f=validate(combine(structuredClone(archive),personal)).sermons[0].sources[0]
      return !archive.sermons[0].sources[0].cuts && cleanIndex(f).cleaned[3][1]==='Romans chapter number 8 and verse 15.'
    }""")
    page.click('text=Keep everything')
    assert page.evaluate("db[0].body.includes('Psalm 123') && db[0].body.includes('Psalm 99')")
    assert not errors,errors
    print('Timed Markdown and private paragraph edits passed')
