"""Check actual Chromium colors, including alpha blended navigation buttons."""
from playwright.sync_api import sync_playwright

contrast = """el=>{
 const rgb=s=>s.match(/[0-9.]+/g).map(Number)
 const lum=channels=>channels.reduce((v,c,i)=>{
   c/=255
   return v+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
 },0)
 let bg=[0,0,0], alpha=1
 for(let node=el; node && alpha>0; node=node.parentElement){
   const [r,g,b,a=1]=rgb(getComputedStyle(node).backgroundColor)
   bg=bg.map((c,i)=>c+alpha*a*[r,g,b][i])
   alpha*=1-a
 }
 const a=lum(bg)+.05,b=lum(rgb(getComputedStyle(el).color).slice(0,3))+.05
 return Math.max(a,b)/Math.min(a,b)
}"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    for width in [390,1280]:
        p=browser.new_page(viewport=dict(width=width,height=850),color_scheme='dark')
        p.route('**/*',lambda r:r.fulfill(path='SermonAtlas.html',content_type='text/html'))
        p.goto('http://localhost/test')
        p.wait_for_selector('#welcome')
        def check(selector):
            for button in p.locator(selector).all():
                ratio=button.evaluate(contrast)
                assert ratio>=4.5,(width,button.inner_text(),ratio)
        p.evaluate("library.sermons=[sermon(source('a.txt',parse('a.txt','Luke 2')))];changed()")
        p.click('#advanced summary')
        p.click('#moreTools')
        check('header button,#tabs button,#manage,#review')
        p.locator('#manage').hover()
        check('#manage')
        p.click('#tabs button:text("Outlines")')
        p.click('text=New outline')
        check('#out button')
        p.click('button:text("Preach")')
        check('#pulpit button')
        p.click('#following')
        check('#pulpit button')
        p.close()
    print('Button contrast passed on phone and desktop')
