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
     const make=text=>sermon(source('test.txt',parse('test.txt',text)))
     library.sermons=[make('Turn in your Bibles to James chapter 5 verses 19 and 20. See also Romans 8.'),
                      make('See Romans 8 once.'),make('Our text is Luke 2.')]
     library.sermons[2].meta.passage='John 1'
     changed()
    }""")
    assert page.evaluate('db.map(d=>passageFor(d.s))')==['James 5:19-20','','John 1']
    def edit():
        page.evaluate('edit(0)')
    def save():
        page.click('#editor button.on')
        page.wait_for_function('!unsaved')
    edit()
    page.fill('[name=title]','Changed')
    save()
    assert page.evaluate('automatic(db[0].s)')
    edit()
    page.fill('[name=passage]','Romans 8')
    save()
    page.reload()
    page.wait_for_selector('article .link')
    assert page.evaluate("groups.get(db[0].s).primary.has('romans 8') && !groups.get(db[0].s).primary.has('james')")
    edit()
    page.fill('[name=passage]','')
    save()
    assert page.evaluate("""()=>{
      const {archive,personal}=separateLibrary()
      return !automatic(validate(combine(archive,personal)).sermons[0])&&!passageFor(db[0].s)
    }""")
    edit()
    page.check('#autoPassage')
    save()
    assert page.evaluate("passageFor(db[0].s)==='James 5:19-20'")
    assert not errors,errors
    print('Primary assignment, edit, reload, opt-out and reset passed')
    page.click('#tabs button:text("Coverage")')
    page.click('button:text("Primary passages")')
    page.click('summary:text("Review automatic")')
    page.locator('#out details button.link').first.click()
    assert page.is_visible('#editor') and 'confidence' in page.inner_text('#editor')
