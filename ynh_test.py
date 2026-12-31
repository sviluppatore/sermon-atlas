"""Browser checks for a disposable nginx fixture. Fake SSO identities only."""
from playwright.sync_api import sync_playwright
import os

origin=os.environ["ATLAS_TEST_ORIGIN"]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    context=browser.new_context()
    page=context.new_page()
    page.set_default_timeout(5000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("dialog",lambda d:d.accept())
    def login(name):
        context.add_cookies([dict(name='testuser',value=name,url=origin)])
        page.goto(origin)
        page.wait_for_selector('#syncPanel summary')
        page.wait_for_selector('body:not([inert])')
        page.click('#syncPanel summary')
        assert name in page.inner_text('#syncMessage')
        assert not page.is_visible('#accessKey')
    assert context.request.get(origin+'/api/session').status==401
    login('alice')
    page.set_input_files('#files',dict(name='sermon.txt',mimeType='text/plain',buffer=b'Grace'))
    page.wait_for_selector('article .link')
    page.evaluate("library.sermons[0].labels=['Personal'];changed()")
    for _ in range(60):
        if page.evaluate("syncBase && syncBase.revision[0]>1 && !syncBusy && !unsaved"):break
        page.wait_for_timeout(100)
    else:raise AssertionError(page.inner_text('#syncMessage'))
    context.add_cookies([dict(name='testuser',value='bob',url=origin)])
    assert page.evaluate("fetch('/api/library',{headers:{'X-Atlas-Session':'alice'}}).then(r=>r.status)")==403
    login('bob')
    assert page.is_checked('#autoSync')
    assert page.evaluate("library.sermons.length===1 && !library.sermons[0].labels.length")
    page.uncheck('#autoSync')
    login('bob')
    assert not page.is_checked('#autoSync')
    login('alice')
    assert page.is_checked('#autoSync')
    assert page.evaluate("library.sermons[0].labels[0]")=='Personal'
    # Simulate a pre-sync installation with local-only work.
    page.evaluate('''async()=>{
      syncBase=null
      library.sermons[0].meta.title='Not connected'
      persist(true)
      await pending
    }''')
    login('alice')
    assert not page.is_checked('#autoSync')
    assert 'Choose Sync now' in page.inner_text('#syncMessage')
    assert page.evaluate("library.sermons[0].meta.title")== 'Not connected'
    assert page.evaluate("requestLibrary('').then(r=>!r.archive.sermons[0].meta.title)")
    page.check('#trustDevice')
    page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    context.set_offline(True)
    page.reload()
    page.wait_for_selector('article .link')
    assert page.evaluate("library.sermons[0].labels[0]")=='Personal'
    assert not errors,errors
    print('SSO fixture passed: two accounts, scoped storage, stale session rejection, private offline access')
