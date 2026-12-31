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
        page.click('#syncPanel summary')
        assert name in page.inner_text('#syncMessage')
        assert not page.is_visible('#accessKey')
    def sync():
        page.evaluate('syncNow()')
        assert 'Synced as' in page.inner_text('#syncMessage'),page.inner_text('#syncMessage')
    assert context.request.get(origin+'/api/session').status==401
    login('alice')
    page.set_input_files('#files',dict(name='sermon.txt',mimeType='text/plain',buffer=b'Grace'))
    page.wait_for_selector('article .link')
    page.evaluate("library.sermons[0].labels=['Personal'];changed()")
    sync()
    context.add_cookies([dict(name='testuser',value='bob',url=origin)])
    assert page.evaluate("fetch('/api/library',{headers:{'X-Atlas-Session':'alice'}}).then(r=>r.status)")==403
    login('bob')
    assert page.evaluate("library.sermons.length")==0
    sync()
    assert page.evaluate("library.sermons.length===1 && !library.sermons[0].labels.length")
    login('alice')
    sync()
    assert page.evaluate("library.sermons[0].labels[0]")=='Personal'
    page.check('#trustDevice')
    page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
    context.set_offline(True)
    page.reload()
    page.wait_for_selector('article .link')
    assert page.evaluate("library.sermons[0].labels[0]")=='Personal'
    assert not errors,errors
    print('SSO fixture passed: two accounts, scoped storage, stale session rejection, private offline access')
