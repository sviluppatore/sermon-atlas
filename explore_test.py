from playwright.sync_api import sync_playwright
import json
from pathlib import Path

with sync_playwright() as pw:
    p=pw.chromium.launch(executable_path='/usr/bin/chromium').new_page()
    p.set_default_timeout(3000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.route('**/*',lambda r:r.fulfill(path='SermonAtlas.html',content_type='text/html'))
    p.goto('http://localhost/test')
    p.wait_for_selector('#welcome')
    p.evaluate("""()=>{
      for(const [name,text,date] of [
       ['A','A story about grace.\\nPhilippians 2:3 speaks of humility.\\nForgive one another and make peace.', '2023-03-01'],
       ['B','Philippians 2:3 and grace.','2024-05-01'],
       ['C','I remember a trip to the mountains.','']]){
        const s=sermon(source(name+'.txt',parse(name+'.txt',text)))
        s.meta={date,speaker:name==='C'?'Sam':'Lee',series:'Lent',passage:name==='A'?'Philippians 2:1-5':''}
        library.sermons.push(s)
      }
      changed()
    }""")
    p.click('#advanced summary')
    p.select_option('#speaker','Lee')
    p.select_option('#series','Lent')
    p.fill('#primary','Philippians')
    p.fill('#fromDate','2023-01-01')
    p.fill('#q','grace')
    p.click('#moreTools')
    p.click('text=Timeline')
    assert '2023' in p.inner_text('#out') and '2024' not in p.inner_text('#out')
    p.click('text=Clear filters')
    assert 'Undated' in p.inner_text('#out')
    p.click('text=Coverage')
    assert p.locator('.heat button').count()==66
    assert p.locator('.heat button',has_text='Philippians').inner_text().endswith('2')
    p.click("button:text('Primary passages')")
    assert p.locator('.heat button',has_text='Philippians').inner_text().endswith('1')
    p.click("button:text('Detected mentions')")
    p.click(".heat button:text('Philippians')")
    p.click(".heat button:text('Philippians 2')")
    assert '2 sermons' in p.inner_text('#out h3')
    p.locator('#out p button.link').nth(1).click()
    assert 'Philippians' in p.inner_text('#cue .focus')
    p.click('#close')
    assert not errors,errors
    p.click('#moreTools')
    p.click('#tabs button:text("Connections")')
    assert 'Philippians 2:3' in p.inner_text('.edge:has-text("Mention · Philippians 2:3")')
    for k in range(2):
        p.locator('.edge:has-text("Mention · Philippians 2:3") button').nth(k).click()
        assert "Philippians" in p.inner_text("#cue .focus")
        if k:
            p.click("#close")
            continue
        p.click("#writing summary")
        p.select_option("#kind","Illustration")
        p.fill("#entryEnd","3")
        p.fill("#memo","PRIVATE <secret>")
        p.click("text=Save entry")
        p.click("#close")
    p.click('text=Notebook')
    assert 'PRIVATE <secret>' in p.inner_text('#out')
    assert 'make peace' in p.inner_text('blockquote')
    for name,private in [('Download backup',True),('Share JSON',False),('Save offline copy',True)]:
        if not private:p.once("dialog",lambda d:d.accept())
        p.click('#fileMenu')
        with p.expect_download() as event:p.get_by_role('button',name=name,exact=True).click()
        data=event.value.path().read_text()
        assert ('PRIVATE' in data)==private
    p.wait_for_function('!unsaved')
    p.reload()
    p.click('text=Notebook')
    assert 'PRIVATE' in p.inner_text('#out')
    assert not errors,errors
    p.click('#moreTools')
    p.click('#tabs button:text("Research")')
    p.fill('#question','Where did I connect forgiveness with reconciliation?')
    p.click('text=Find evidence')
    assert '1 sermon contains' in p.inner_text('#answers')
    p.click('#answers .link')
    assert 'Forgive one another and make peace.' in p.inner_text('#cue')
    p.click('#close')
    p.fill('#question','When did I last preach on grace?')
    p.click('text=Find evidence')
    assert '2024-05-01' in p.inner_text('#answers h3:first-child >> nth=0')
    p.fill('#question','Where did I mention butterflies?')
    p.click('text=Find evidence')
    assert 'Insufficient evidence' in p.inner_text('#answers')
    p.fill('#question','mountains')
    p.click('text=Suggest illustrations')
    assert 'I remember' in p.inner_text('#answers blockquote')
    p.click('text=Save as illustration')
    assert p.input_value('#kind')=='Illustration'
    assert not errors,errors
    print("Exploration and research checks passed")
    p.click('#close')
    p.select_option('#answers select','1')
    assert '1 of 1' in p.inner_text('#reviewStats')
    with p.expect_download() as event:p.click('text=Export private reviews')
    item=json.loads(event.value.path().read_text())[0]
    assert item['source']=='C.txt' and item['excerpt']=='I remember a trip to the mountains.'
    p.once("dialog",lambda d:d.accept())
    p.click('#fileMenu')
    with p.expect_download() as event:p.click('#fileDialog button:text("Share JSON")')
    assert 'reviews' not in event.value.path().read_text()
    p.wait_for_function('!unsaved')
    p.reload()
    p.click('#moreTools')
    p.click('#tabs button:text("Research")')
    assert '1 of 1' in p.inner_text('#reviewStats')
    p.evaluate("""()=>{
     for (const [name,text] of [['D','Forgiveness bridges broken relationships'],['E','Forgiveness heals broken relationships'],['F','Restoring broken relationships'],['G','Mercy '+'light '.repeat(200)+'reconciliation']]){
      library.sermons.push(sermon(source(name+'.txt',parse(name+'.txt',text))))
     }
     changed()
    }""")
    p.fill('#question','mercy and reconciliation')
    p.click('text=Find evidence')
    assert 'Insufficient evidence' in p.inner_text('#answers')
    p.fill('#question','forgiveness')
    p.click('text=Find evidence')
    assert 'Restoring broken relationships' in p.inner_text('#answers')
    assert 'incomplete evidence' in p.inner_text('#answers')
    assert not errors,errors
    print('Review export, long transcripts and related vocabulary passed')
