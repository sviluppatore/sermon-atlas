# Sermon Atlas

Search a pastor’s transcripts, explore shared themes and Scripture references, and follow a result to the words that support it.

[Download the offline app](https://raw.githubusercontent.com/sviluppatore/sermon-atlas/main/SermonAtlas.html) · [Development roadmap and Codex handoff](ROADMAP.md)

Save the HTML file locally and open it in a browser. Choose **Import transcripts** and select VTT, TXT, MD, Markdown or mixed ZIP files. Try searching for a phrase, opening a timestamp or line number, and selecting a shared passage to find related sermons.

**Getting started** — Use Library to search and read. Coverage shows Bible books and chapters. Notebook holds personal notes. Outlines helps you prepare a message. Choose Help for a walkthrough, More tools for research and cleanup, and Library files for backups, restore and sharing.

## Keep your library safe

Check the save status under the filters. IndexedDB autosaves in the same browser profile and location where supported. A moved file, private window, browser cleanup or storage restrictions can make data unavailable. If you see a tab-only warning, export before closing.

- **Backup JSON** stores your library, original imported text, metadata and tags. **Restore** accepts a backup or an older saved Atlas HTML file. Review the counts before replacing your library. Back up first.
- **Save offline copy** creates a standalone app containing your library. When a snapshot differs from browser storage, you can inspect it in memory separately.
- Both exports contain private text in plain sight. Keep all real data outside this public repository.

## Organize sermons

1. Use **Edit sermon** for title, date, speaker, series, service, primary passage and comma-separated custom tags. Select a custom tag and use **Manage selected tag** to rename, merge or remove it across the library.
2. Open a transcript and expand **Tag excerpts**. Use the numbered rows beside source locations. Excerpt tags and sermon tags share the custom filter. Automatic mentions stay separate.
3. **Review matches** suggests possible duplicates. Changed files stay separate, preserving the original tags. Grouping combines sources and tags, keeps the first sermon’s conflicting details after confirmation, and counts the group once. **Keep separate** dismisses a pair.
4. Expand **Sources** to group manually, inspect original text, set the preferred reading source or split a source into a new sermon. Splitting copies current shared details and tags. Back up before grouping to retain earlier metadata.
5. Search checks all sources. The card shows one matching source. A matching caption link requires a unique identical row of at least 24 characters in the text and grouped captions. Other text retains line references.

## Development

Edit `template.html` (interface, search and import), `library.js` (backup), `storage.js` (IndexedDB), `edits.js` (metadata and tags) or `sources.js` (groups) and run `python3 build.py` from the repository root. Commit the regenerated `SermonAtlas.html` alongside source changes. The build embeds [fflate 0.8.4](https://github.com/101arrowz/fflate) and its [MIT license](vendor/fflate/LICENSE). No package installation or server is required.

On a clean checkout, rebuilding should leave `git diff --exit-code -- SermonAtlas.html` clean. See the [regression checklist](ROADMAP.md#regression-checklist) before shipping changes.

Run `python3 test.py` with Python Playwright and Chromium at `/usr/bin/chromium`. It serves synthetic documents via intercepted localhost requests. Direct file URL storage varies by browser. Check it separately on the target device.

## Explore the archive

- **Timeline** sorts sermons newest first and puts undated records in a separate group. Under **More filters**, combine speaker, series, service, inclusive dates and a primary book or passage with a phrase and tag. To find the last sermon on Philippians, enter Philippians under primary passage and open Timeline.
- **Coverage** uses the 66-book Protestant list. Use All references or filter by primary passages, Scripture tags or detected mentions. Select a book, then a chapter. The results appear below the cells. Zero means no recognized match in this filtered library. Missing transcripts, abbreviations, spoken numbers and complex passage ranges can affect the counts.
- **Connections** shows a selected sermon and its neighbors. Each labeled link has two buttons. Select either one to check its evidence. Metadata-only connections open the beginning of the transcript.
- **Notebook** collects private notes, bookmarks and illustrations. Open a source, expand the private entry controls, set the start and end rows and save. Quotes are drawn from the stored transcript rows.

## Ask a research question

Clear unrelated filters, open **Research** and try “Where did I connect forgiveness with reconciliation?” or “When did I last preach on grace?” Use **Suggest illustrations** with a topic or an empty question to find possible stories. Open a citation to inspect its context. Confirm the selected rows before saving a bookmark or illustration.

Search runs entirely in the browser. It uses English word groups, overlapping excerpts and vocabulary learned from matching passages. It ranks by concept coverage, recency for time questions and similarity to the local context. One excerpt per sermon is shown. The summary reports counts and dates. Related leads can be incomplete or wrong. Results cannot establish a theological position, recognize every paraphrase or replace a pastor’s judgment. Long single lines can produce partial excerpts linked to their full line.

**Review citation** records a private judgment. Export private reviews to compare results with the pastor’s assessment. The displayed percentage describes rated results only. Questions, quotes and filenames in a review export are sensitive.

## Sharing and development

**Share JSON** exports source rows, IDs, filenames and sermon metadata. It omits notes, bookmarks, illustrations, reviews, raw file copies and all custom tags. Review the remaining content for personal details. No button sends files to another person.

Run `python3 explore_test.py` after the baseline checks for coverage, timelines, graph links, privacy, research and review export. See `explore.js`, `connections.js`, `notebook.js` and `research.js` for those features.

## Draft a sermon outline

Choose **Outlines → New outline** even with an empty library. Enter a title, Scripture and central idea. Edit the suggested sections, add points or move them up and down. The outline selector switches between private drafts. Changes follow the same autosave status as the rest of your library.

**Start from transcript** creates a separate draft from one selected source. It uses Markdown headings and explicit cues such as “Point one” and “Finally” at the start of a row. Each detected heading links to its source row. If no cues are found, the standard template links to the opening row. Review the structure and write your own notes.

To collect evidence, open a transcript and expand **Add to outline** at the top. Choose the draft and section, set the first and last row numbers and attach the excerpt. The source link reopens that range. Detaching a quote leaves the transcript intact.

**Export Markdown** downloads only the current outline with its notes, quotations and source locations. Treat it as private. Backup JSON and saved HTML include all drafts. Share JSON omits them. Use the current app for restoring outline backups. Test the workflow with `python3 outline_test.py`.

## Mobile, preaching and optional church sync

The downloadable HTML remains local. Open an outline and select **Preach** for adjustable text, section navigation and a screen wake request. The [Docker deployment guide](DEPLOY.md) covers the installable HTTPS version, offline caching, individual keys, the shared archive and private account data. No cloud provider is required.

## YunoHost

See [Native YunoHost installation](YUNOHOST.md) to use existing portal users, app permissions and server backups. The packaging manifest and lifecycle hooks are at the repository root. The Docker deployment retains its own key-based authentication.

## Coverage and service transcript cleanup

Coverage opens on **All references**. Primary passages, Scripture-shaped custom tags (including excerpt tags) and automatic transcript mentions each contribute to the book and chapter totals. A sermon with multiple matching sources counts once per cell. Select a book or chapter to see why each sermon counted. The separate views let you distinguish intentional preaching from a passing reference. Private tags and cleanup choices may produce different counts for different users.

**Cleanup** automatically checks existing and new sources for musical symbols, song headings, music cues, repeated refrains and explicit service boundaries. Confident matches are hidden from normal reading, phrase search, automatic Scripture and theme detection, research and new outline suggestions. Repeated lines by themselves are review suggestions. Detection is local and heuristic. It can miss unmarked lyrics and hide speech, especially when a caption contains both. Check the source before relying on the results.

Open Cleanup from the navigation or a sermon card. Inspect original rows, set the first and last rows and choose **Keep only this range** to isolate the message. Hide or restore individual ranges, keep everything, reset to automatic or download the cleaned TXT. Manual decisions are private and persist in backups and account sync. Cleanup retains all original rows, existing citations, personal annotations and explicit tags. Shared data and backups still include the original service content. Use the cleaned TXT if you want a separate text file containing only included rows.

Run `python3 cleanup_test.py` for the Romans 8 and cleanup regression cases.

### Timed Markdown cleanup

For Markdown with a Full Transcription heading and timed sections, Cleanup estimates sermon boundaries from spoken transitions and some common refrains. Review the first and last included rows, especially for special services or music within the message. When no opening is recognized, the spoken sections stay available for review. Use Adjust a paragraph to keep text between exact phrases in an original row. Keep everything disables automatic cuts for that source. Reset to automatic reapplies detection. Search and cleaned TXT use the selection. Saved citations still refer to original rows.

Coverage counts distinct sermons. All references combines detected mentions, Scripture tags and primary passages. A mention alone does not establish that a passage was the main text.

### Automatic primary passages

Coverage → Primary passages → Review automatic and unassigned passages opens a list of sermons to check. Select a title to see the supporting excerpt. You can also use Edit sermon in Library. Type a correction and save to override detection. Uncheck automatic assignment to confirm the current value or leave the field blank. Check it again to resume detection.

The browser ranks references in cleaned text using opening instructions, reading ranges and repetition. Close ties and weak evidence stay unassigned. Confidence describes the signals found, not a measured probability. Automatic results recalculate locally when sources or private cleanup change. Saved corrections and opt-outs belong to the shared sermon and persist in backups. No external AI service is used.
