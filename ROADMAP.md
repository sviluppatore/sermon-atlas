# Sermon Atlas · Codex handoff

## Start the next Codex session

> Read README.md and ROADMAP.md. Rebuild with python3 build.py and run python3 test.py and python3 explore_test.py. The planned implementation through Phase 3 is in place. Prioritize validation with the pastor before changing retrieval. Keep private examples, reviews and populated backups out of Git. Preserve the single-file workflow and existing backups.

## Current handoff

Phase 1 shipped in b46a40e, b098891, 1848beb and 0d6d7ad. Phase 2 shipped in 14abeea and f9289bd. Phase 3 shipped in c50a577 and d85a756. The milestones below preserve the original scope.

Phase 2 uses one count per grouped sermon. Coverage defaults to the 66-book Protestant canon. Notes, bookmarks and illustrations attach to source rows. Private exports include them. Shared JSON uses an explicit list of allowed fields.

Phase 3 uses local concept matching and sparse word-context similarity. It provides extractive answers and ranked leads without a remote model. Optional reviews attach to an exact question and source excerpt. Browser tests use synthetic passages. No pastor-reviewed evaluation set was supplied, so real-world accuracy is pending.

### Pastor review protocol

1. Keep a private backup and open it on the target device. Confirm autosave after closing and reopening. Check a mix of short captions and longer text sources.
2. Before searching, have the pastor identify known sermons and source lines for several questions. Include a primary passage, a passing mention, two related themes, an illustration and a question with no supporting sermon.
3. Open the cited locations. Rate each excerpt and export private reviews. Separately record expected sermons that search missed. Compare supported citations among reviewed hits and known sermons recovered among expected sermons. Track unanswered questions separately.
4. Report aggregate findings without private text. Test changes against the same questions and add anonymized synthetic regression cases.

Version 1 stores sermons with nested sources. The first source is preferred. Derived search indexes are rebuilt on load. Excerpt ranges use zero-based inclusive row positions within one immutable source. Legacy HTML recovers only the rows present in that snapshot. Changed files get new IDs and same-path warnings. Grouping retains source IDs and the first sermon ID. Splitting assigns a new sermon ID. See README.md for user workflows.

Tested with synthetic data in Chromium on a simulated localhost origin. Direct file navigation was blocked by the development browser. Check autosave on the pastor’s device and verify reference accuracy with authorized samples. Large-library performance remains unmeasured. Each save writes the library as one transaction.

## Product goal

Help a pastor answer “What have I preached, when, and where did I say it?” Every result should lead back to the transcript in context. Incomplete VTT captions prompted support for fuller text sources. Preserve the distinction between a sermon, its source files and the app’s interpretation.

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

## Mobile and hosting follow-up

The outline editor, touch layouts, preaching view, installable app and optional multi-user sync are implemented. See DEPLOY.md. Run outline_test.py and mobile_test.py in addition to the earlier suites. Test first on a disposable deployment. Outstanding field checks include actual iOS and Android installation, the church proxy, backup recovery and pastor review of retrieved passages.
