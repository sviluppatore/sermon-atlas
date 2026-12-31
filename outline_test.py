from playwright.sync_api import sync_playwright
import json

with sync_playwright() as pw:
    page=pw.chromium.launch(executable_path='/usr/bin/chromium').new_page()
    page.set_default_timeout(3000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.route("**/*",lambda r:r.fulfill(path="SermonAtlas.html",content_type="text/html"))
    page.goto("http://localhost/test")
    def download(selector):
        if selector in ["#save","#backup","#fileDialog button:text('Share JSON')"]:page.click("#fileMenu")
        with page.expect_download() as d:page.click(selector)
        return d.value.path().read_text()
    page.click("text=Outlines")
    page.click("text=New outline")
    page.fill("#draftTitle","Private outline")
    page.fill("[data-field=idea]","Central theme")
    page.wait_for_function("!unsaved")
    page.reload()
    page.click("text=Outlines")
    assert page.input_value("[data-field=idea]")=="Central theme"
    page.click("text=Add section")
    page.locator("[data-field=heading]").last.fill("Prayer")
    page.locator("button",has_text="Move up").last.click()
    assert "Private outline" in download("#save")
    page.wait_for_function("!unsaved")
    page.reload()
    page.click("text=Outlines")
    assert page.locator("[data-field=heading]").nth(3).input_value()=="Prayer"
    page.set_input_files("#files",dict(name="grace.md",mimeType="text/plain",buffer=b"# Grace\nA quotation.\n## Prayer\nPray today."))
    page.click("article .link")
    page.click("#clipTools summary")
    page.fill("#clipFrom","2")
    page.fill("#clipTo","2")
    page.click("text=Attach excerpt")
    page.click("#close")
    page.click("#tabs button:text('Outlines')")
    assert "A quotation." in page.inner_text("blockquote")
    md=download("text=Export Markdown")
    assert "Line 2" in md and "> A quotation." in md
    page.select_option("#outlineSource","0")
    page.click("text=Start from transcript")
    assert page.locator("[data-field=heading]").count()==2
    page.locator(".plan .link",has_text="Line 3").click()
    assert "Prayer" in page.inner_text("#cue .focus")
    page.click("#close")
    page.once("dialog",lambda d:d.accept())
    assert "outlines" not in json.loads(download("#fileDialog button:text('Share JSON')"))
    backup=download("#backup")
    assert len(json.loads(backup)["outlines"])==2
    page.once("dialog",lambda d:d.accept())
    page.click("text=Delete outline")
    page.once("dialog",lambda d:d.accept())
    page.set_input_files("#restore",dict(name="backup.json",mimeType="application/json",buffer=backup.encode()))
    page.wait_for_function("drafts().length===2")
    assert not errors,errors
    print("Outline checks passed")
