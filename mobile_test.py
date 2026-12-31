"""Exercise a disposable server with synthetic accounts and browser profiles."""
import os, subprocess, tempfile, time, urllib.request
from playwright.sync_api import sync_playwright

url=os.getenv('TEST_URL','http://127.0.0.1:18879')
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    env=dict(os.environ,ATLAS_DB=tmp+'/test.sqlite',ATLAS_ORIGIN=url,PORT=url.split(':')[-1])
    docker=os.getenv('TEST_CONTAINER')
    cli=(['docker','exec',docker] if docker else [])+['node','server.mjs']
    server=None if docker else subprocess.Popen(cli,env=env)
    try:
        for _ in range(50):
            try:
                urllib.request.urlopen(url,timeout=1).close()
                break
            except OSError: time.sleep(.1)
        keys=[subprocess.check_output(cli+['issue',account],env=env,text=True).strip() for account in ['sample-a','sample-b']]
        b=pw.chromium.launch(executable_path='/usr/bin/chromium')
        errors=[]
        def device(width):
            p=b.new_context(viewport=dict(width=width,height=780),has_touch=True,is_mobile=True).new_page()
            p.set_default_timeout(4500)
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('dialog',lambda d:d.accept())
            p.goto(url)
            p.wait_for_selector('#welcome')
            p.evaluate("navigator.serviceWorker.ready.then(()=>true)")
            p.click('#syncPanel summary')
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert p.eval_on_selector("header img","img=>img.complete && img.naturalWidth===128")
            return p
        def sync(p,key):
            p.fill('#accessKey',key)
            p.click('#syncPanel button.on')
            for _ in range(120):
                if p.evaluate("!syncBusy && !unsaved"):break
                time.sleep(.05)
            result=p.text_content('#syncMessage')
            assert 'Synced as' in result,result
        a=device(375)
        a.set_input_files('#files',dict(name='Sunday.txt',mimeType='text/plain',buffer=b'John 3:16\nThe message.'))
        a.wait_for_selector('article .link')
        a.evaluate("""()=>{
          const s=library.sermons[0]
          s.labels=['private-tag']
          s.sources[0].annotations=[{kind:'Note',start:0,end:0,note:'private-remark'}]
          s.meta.title='Sunday'
          changed()
        }""")
        a.click('#tabs button:text("Outlines")')
        a.click('text=New outline')
        a.fill('#draftTitle','Private draft')
        a.locator('[data-field=notes]').first.fill('private-reading')
        a.click('button:text("Preach")')
        assert 'private-reading' in a.inner_text('#sermonPage')
        a.click('[aria-label="Larger text"]')
        a.click('#following')
        assert '2 / 4' in a.inner_text('#sectionCount')
        a.click('button:text("Exit")')
        sync(a,keys[0])
        t=device(820)
        sync(t,keys[1])
        assert t.inner_text('article h3')=='Sunday'
        assert 'private' not in t.evaluate('JSON.stringify(library)').lower()
        assert 'raw' not in t.evaluate('JSON.stringify(library)')
        phone=device(390)
        sync(phone,keys[0])
        assert 'private-remark' in phone.evaluate('JSON.stringify(library)')
        assert phone.evaluate('drafts()[0].title')=='Private draft'
        t.evaluate("library.sermons[0].meta.title='Revised';changed()")
        sync(t,keys[1])
        a.evaluate("library.outlines[0].title='New private draft';changed()")
        sync(a,keys[0])
        assert a.evaluate("library.sermons[0].meta.title")=='Revised'
        assert a.evaluate("drafts()[0].title")=='New private draft'
        phone.evaluate("library.sermons[0].meta.title='Concurrent';changed()")
        phone.evaluate("pending")
        phone.evaluate("syncNow(true)")
        assert 'Conflict' in phone.inner_text('#syncMessage')
        assert phone.evaluate("library.sermons[0].meta.title")=='Concurrent'
        assert a.evaluate("fetch('/api/library').then(r=>r.status)")==401
        assert a.evaluate("""async()=>{const c=await caches.open((await caches.keys())[0]);return (await c.keys()).every(r=>!r.url.includes('/api/'))}""")
        a.context.set_offline(True)
        a.reload()
        a.wait_for_selector('article .link')
        assert a.evaluate("drafts()[0].title")=='New private draft'
        assert not errors,errors
        print('Phone, tablet, offline, sync isolation and conflict checks passed')
    finally:
        if server:server.terminate();server.wait()
