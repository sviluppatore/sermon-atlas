# Sermon Atlas · Codex handoff

## Start the next Codex session

> Read README.md, ROADMAP.md and template.html. Implement milestone 1A only. Start with synthetic regression tests, then add versioned library export and validated restore. Preserve existing offline HTML copies, source locations and the single-file workflow. Rebuild SermonAtlas.html, run the tests and report what was verified and any browser limitations. Keep real sermons and populated exports out of Git.

## Product goal

Help a pastor answer “What have I preached, when, and where did I say it?” Every result should lead back to the transcript in context. Incomplete VTT captions prompted support for fuller text sources. Preserve the distinction between a sermon, its source files and the app’s interpretation.

## Working baseline

- A single offline HTML file supports system, dark and light themes. The theme preference can persist locally. The library lives in memory until the user saves an HTML copy.
- Import individual WebVTT, TXT, MD and Markdown files or mixed ZIPs. Empty and captionless inputs are counted separately. A valid file at an existing path replaces that record. Different paths count separately, even for the same sermon.
- Case-insensitive phrase and filename search, Scripture and keyword theme lists, and shared filters lead to timestamped cues or original line numbers. Numeric references and keywords can miss spoken forms or count incidental mentions. Counts represent files mentioning a topic.
- In template.html, parse produces location/text pairs. index builds normalized search text, row offsets and detected tags. init and render populate the library. readAt opens the source. The save handler embeds JSON in the data script as an array of [filename, rows] pairs. Recompute derived indexes after loading.
- Browser checks used synthetic files. The original sermon archive was unavailable. Validate accuracy on authorized local samples before drawing conclusions about coverage.

The following milestones are proposals. Database storage, editable metadata and custom tags are still open work.

## Phase 1 · Preserve the library and the pastor’s work

### 1A · Portable backup and recovery

- Give each sermon and source a stable ID. Begin with one source per existing record. Preserve filename, format, row order, original text and location labels. Keep IDs independent of titles and paths.
- Export versioned JSON. Read older embedded arrays and offer migration from previous saved HTML copies by parsing only the data script as inert JSON. Never execute imported HTML. Keep Save offline copy working.
- Validate types, IDs, references and schema version before changing the library. Preview counts and require explicit confirmation for replacement. Warn that exports contain private text.
- **Done when** a mixed library survives export and restore in a fresh browser with identical search results and locations. Corrupt, unsupported or cancelled restores leave the current library intact. Repeated loads preserve IDs.

### 1B · Local persistence

- Evaluate IndexedDB behind a small storage interface. Test local file URLs in target browsers first. Access can vary by browser and file location. Browser data may be cleared. Keep portable backups and an in-memory fallback with clear save status.
- Save changes transactionally. Handle quota failure and unavailable storage. Keep an opened snapshot separate from newer stored data until the user chooses which to use.
- **Done when** reopening the same supported location restores edits, failed writes are visible and opening an older snapshot cannot silently erase work.

### 1C · Metadata and custom tags

- Edit title, preaching date, speaker, series, service and primary passage. Allow unknown values. Distinguish primary passages from automatic mentions.
- Let the pastor create, rename, merge, remove and filter tags such as “Marriage counseling” or “Easter”. Separate pastor-created tags from automatic themes. Support sermon-level assignments first, then source excerpts with start and end rows.
- **Done when** tag edits propagate across sermons, survive backup and reindexing, and combine with phrase search. Removing a tag preserves sermon text.

### 1D · Multiple sources and duplicate review

- Detect identical content and suggest possible matches by title and date. Let the pastor group, split or keep sources separate. Preserve original files and flag conflicting replacements.
- Prefer the fuller text for reading when chosen. Link VTT timings only where alignment is reliable. Retain line references for unmatched text and flag stale excerpt links after replacement.
- **Done when** a confirmed TXT/VTT pair counts once, both sources remain inspectable and a paragraph missing from captions never receives an invented timestamp.

## Phase 2 · Explore preaching history

1. Combine date, speaker, series, tag, passage and phrase filters. Add a timeline with a separate undated group.
2. Build a Bible coverage heatmap with separate views for primary passages and mentions. Label the selected Bible book list and account for missing transcripts. Let each cell open the underlying sermons.
3. Connect sermons through shared passages and tags. Show why each connection exists and link both ends to supporting evidence.
4. Add private notes, bookmarks and an illustration library with exact excerpts. Include annotations in private backups and provide a way to omit them from shared copies.

**Acceptance question** — Can the pastor find the last sermon on Philippians, distinguish it from a passing mention and verify the passage in context?

## Phase 3 · Research with citations

Explore semantic search, related ideas, illustration suggestions and natural-language questions such as “Where did I connect forgiveness with reconciliation?” Start with retrieval and cited excerpts. Label generated interpretations, distinguish quotations from summaries and say when evidence is insufficient. Keep external processing opt-in. Treat transcript content as untrusted data. Evaluate citation accuracy against pastor-reviewed examples.

## Regression checklist

- Use synthetic fixtures only. Include a phrase spanning two VTT cues, Markdown emphasis, blank lines, a numeric reference and an empty same-name replacement.
- Import directly and in a mixed ZIP. Confirm empty files preserve existing content and filters. Report malformed files separately.
- Verify shared Scripture and theme counts, phrase search, correct timestamp or line, and surrounding text. Confirm HTML-like text stays inert.
- Switch appearance modes, save an offline copy and reopen it without network access. Confirm every record remains searchable.
- Rebuild from a clean checkout. Ensure the tracked app contains an empty data array and no personal content.
