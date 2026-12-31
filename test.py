"""Synthetic end-to-end checks. No network or real sermon data."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

def upload(selector, name, body):
    page.set_input_files(selector, dict(name=name, mimeType="text/plain", buffer=body.encode()))
    page.wait_for_function("s=>!document.querySelector(s).value", arg=selector)

def download(selector):
    page.click("#fileMenu")
    with page.expect_download() as event:
        page.click(selector)
    return event.value.path().read_text()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium")
    page = browser.new_context().new_page()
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
    if not page.is_visible("#custom"): page.click("#advanced summary")
    page.select_option("#custom","family")
    page.click("article .link")
    page.click("#cue summary:text('Tag excerpts')")
    page.fill("#last","2")
    page.fill("#labelText","Test excerpt")
    page.get_by_role("button",name="Tag excerpt",exact=True).click()
    page.click("#close")
    page.wait_for_function("!unsaved")
    page.reload()
    if not page.is_visible("#custom"): page.click("#advanced summary")
    page.select_option("#custom","test excerpt")
    assert page.inner_text("article h3")=="Sample"
    assert not errors,errors
    if not page.is_visible("#custom"): page.click("#advanced summary")
    page.select_option("#custom","")
    line="This sentence also appears in the captions."
    upload("#files","Sunday.txt",line+"\nMissing paragraph")
    upload("#files","Sunday.vtt","WEBVTT\n\n00:00:01.000 --> 00:00:03.000\n"+line)
    page.click("#review")
    page.once("dialog",lambda d:d.accept())
    page.click("#pairs button:text('Group sources')")
    page.fill("#q","Missing paragraph")
    assert "1 of 3 sermons" in page.inner_text("#status")
    page.click("article .link")
    assert page.locator("#cue button",has_text="Matching caption").count()==1
    assert "Matching caption" not in page.inner_text("#r1")
    page.click("#cue button:text('Matching caption')")
    assert "Sunday.vtt" in page.inner_text("#cue")
    page.click("#close")
    page.click("article .tools > summary")
    page.click("article summary:text('Sources')")
    page.click("button:text('Use for reading')")
    page.fill("#q","")
    assert page.evaluate("library.sermons.at(-1).sources[0].name")=="Sunday.vtt"
    grouped=download("#backup")
    page.fill("#q","Missing paragraph")
    page.click("article .tools > summary")
    page.click("article summary:text('Sources')")
    page.once("dialog",lambda d:d.accept())
    page.locator("button",has_text="Split").last.click()
    assert "1 of 4 sermons" in page.inner_text("#status")
    page.click("#review")
    page.click("#pairs button:text('Keep separate')")
    assert page.is_disabled("#review")
    page.once("dialog",lambda d:d.accept())
    upload("#restore","grouped.json",grouped)
    assert download("#backup")==grouped
    assert not errors,errors
    # Conflicting file paths never retarget old excerpts.
    upload("#files","A.txt","A revised version")
    page.click("#review")
    assert "Check excerpt tags" in page.inner_text("#pairs")
    page.click("#matches button:text('Close')")
    if not page.is_visible("#custom"): page.click("#advanced summary")
    page.select_option("#custom","family")
    answers=iter(["Easter",None])
    def respond(dialog):
        answer=next(answers)
        if answer is None:
            dialog.accept()
        else:
            dialog.accept(answer)
    page.on("dialog",respond)
    page.click("button:text('Manage selected tag')")
    page.remove_listener("dialog",respond)
    assert page.evaluate("library.sermons[0].labels")==["Easter"]
    page.fill("#q","grace")
    assert page.locator("article h3").count()==1
    current=download("#backup")
    invalid=json.loads(current)
    invalid["sermons"][0]["sources"][0]["ranges"][0]["end"]=100
    upload("#restore","invalid.json",json.dumps(invalid))
    assert download("#backup")==current
    page.wait_for_function("!unsaved")
    # A stale tab cannot overwrite a newer revision.
    other=page.context.new_page()
    other.route("**/*",lambda r:r.fulfill(path="SermonAtlas.html",content_type="text/html"))
    other.goto(page.url)
    other.wait_for_selector("article .link")
    upload("#files","test.md","**Prayer**")
    page.wait_for_function("!unsaved")
    other.evaluate("changed()")
    other.wait_for_function("document.querySelector('#storage').textContent.includes('tab only')")
    assert other.evaluate("unsaved")
    # Open a downloaded HTML snapshot on a fresh origin.
    fresh=browser.new_page()
    fresh.route("**/*",lambda r:r.fulfill(body=snapshot,content_type="text/html"))
    fresh.goto("http://localhost/copy")
    fresh.wait_for_selector("article .link",timeout=3000)
    assert fresh.evaluate("library")==json.loads(backup)
    assert not errors,errors
    print("Phase 1 browser checks passed")
