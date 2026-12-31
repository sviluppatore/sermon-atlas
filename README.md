# Sermon Atlas

Search a pastor’s transcripts, explore shared themes and Scripture references, and follow a result to the words that support it.

[Download the offline app](https://raw.githubusercontent.com/sviluppatore/sermon-atlas/main/SermonAtlas.html) · [Development roadmap and Codex handoff](ROADMAP.md)

Save the HTML file locally and open it in a browser. Choose **Import transcripts** and select VTT, TXT, MD, Markdown or mixed ZIP files. Try searching for a phrase, opening a timestamp or line number, and selecting a shared passage to find related sermons.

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
