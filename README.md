# Sermon Atlas

Search a pastor’s transcripts, explore shared themes and Scripture references, and follow a result to the words that support it.

[Download the offline app](https://raw.githubusercontent.com/sviluppatore/sermon-atlas/main/SermonAtlas.html) · [Development roadmap and Codex handoff](ROADMAP.md)

Save the HTML file locally and open it in a browser. Choose **Import transcripts** and select VTT, TXT, MD, Markdown or mixed ZIP files. Try searching for a phrase, opening a timestamp or line number, and selecting a shared passage to find related sermons.

**Before closing the tab**, choose **Save offline copy**. Reopen that downloaded copy to resume. It contains the entire library in plain text. This repository is public. Keep real transcripts, backups and populated copies outside the repository.

## Development

Edit `template.html` and run `python3 build.py` from the repository root. Commit the regenerated `SermonAtlas.html` alongside source changes. The build embeds [fflate 0.8.4](https://github.com/101arrowz/fflate) and its [MIT license](vendor/fflate/LICENSE). No package installation or server is required.

On a clean checkout, rebuilding should leave `git diff --exit-code -- SermonAtlas.html` clean. See the [regression checklist](ROADMAP.md#regression-checklist) before shipping changes.
