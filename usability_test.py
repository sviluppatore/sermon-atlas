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
    for width in [360,768,1280]:
        page.set_viewport_size(dict(width=width,height=850))
        page.click('header button:text("Help")')
        assert page.is_visible('#guide')
        page.click('#guide button')
        page.evaluate("""()=>{
         const f=source('Sunday.txt',parse('Sunday.txt','Open your Bibles to Romans chapter 8. This morning we are looking at the hope of the gospel.'))
         const s=sermon(f)
         s.meta.title='Living in Hope'
         library.sermons=[s]
         changed()
        }""")
        page.fill('#q','Romans 8')
        assert page.is_visible('.sermon') and not page.is_visible('#custom')
        page.click('#resetFilters')
        page.click('#moreTools')
        assert page.is_visible('#extras')
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        page.click('#moreTools')
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        page.click('button:text("Read transcript")')
        assert 'hope of the gospel' in page.inner_text('#cue')
        page.click('#close')
    assert not errors,errors
    print('Help, spoken passage search, navigation and reading passed')
