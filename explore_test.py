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
    p.click('text=Timeline')
    assert '2023' in p.inner_text('#out') and '2024' not in p.inner_text('#out')
    p.click('text=Clear filters')
    assert 'Undated' in p.inner_text('#out')
    p.click('text=Coverage')
    assert p.locator('.heat button').count()==66
    assert p.locator('.heat button',has_text='Philippians').inner_text().endswith('1')
    p.click("button:text('Detected mentions')")
    p.click(".heat button:text('Philippians')")
    p.click(".heat button:text('Philippians 2')")
    assert '2 sermons' in p.inner_text('#out h3')
    p.locator('#out p button.link').nth(1).click()
    assert 'Philippians' in p.inner_text('#cue .focus')
    p.click('#close')
    assert not errors,errors
