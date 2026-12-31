"""Synthetic end-to-end checks. No network or real sermon data."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

def upload(selector, name, body):
    page.set_input_files(selector, dict(name=name, mimeType="text/plain", buffer=body.encode()))
    page.wait_for_function("s=>!document.querySelector(s).value", arg=selector)

def download(selector):
    with page.expect_download() as event:
        page.click(selector)
    return event.value.path().read_text()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    page = browser.new_page()
    page.set_default_timeout(3000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", lambda r: r.fulfill(path="SermonAtlas.html", content_type="text/html"))
    page.goto("http://localhost/atlas")
    page.wait_for_selector("#welcome")
    upload("#files","A.txt","Hello\n\nJohn 3:16 grace </script>")
    upload("#files","B.vtt","WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nGrace")
    backup = download("#backup")
    assert len(json.loads(backup)["sermons"]) == 2
    snapshot = download("#save")
    assert "grace </script>" not in snapshot
    page.once("dialog",lambda d:d.dismiss())
    upload("#restore","test.json",backup)
    upload("#restore","broken.json", '{"version":99}')
    assert download("#backup")==backup
    page.once("dialog",lambda d:d.accept())
    upload("#restore","old.html",'<script>window.evil=true</script><script id=data type=application/json>[["old.md",[["Line 1","**Hope**"]]]]</script>')
    assert not page.evaluate("window.evil") and page.evaluate("db.length")==1
    page.once("dialog",lambda d:d.accept())
    upload("#restore","saved.html",snapshot)
    assert download("#backup")==backup
    page.fill("#q","John")
    page.click("article .link")
    assert "Line 3" in page.inner_text("#cue .focus")
    page.click("#close")
    assert not errors,errors
    page.wait_for_function("!unsaved")
    page.reload()
    page.wait_for_selector("article .link")
    assert download("#backup")==backup
    page.evaluate("storage.close()")
    upload("#files","C.txt","Test")
    page.wait_for_function("storageStatus && document.querySelector('#storage').textContent.includes('tab only')")
    assert page.evaluate("unsaved && db.length===3")
    page.evaluate("unsaved=false")
    page.reload()
    page.wait_for_selector("article .link")
    assert download("#backup")==backup
    page.locator("article button",has_text="Edit sermon").first.click()
    page.fill('[name=title]',"Sample")
    page.fill('[name=labels]',"Easter, Family")
    page.click("#editForm button.on")
    page.select_option("#custom","family")
    page.click("article .link")
    page.click("#cue summary")
    page.fill("#last","2")
    page.fill("#labelText","Test excerpt")
    page.get_by_role("button",name="Tag excerpt",exact=True).click()
    page.click("#close")
    page.wait_for_function("!unsaved")
    page.reload()
    page.select_option("#custom","test excerpt")
    assert page.inner_text("article h3")=="Sample"
    assert not errors,errors
