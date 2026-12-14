# Journey editor: Review

Part of the [Journey editor spec](./overview.md). The per-file diff against the uploaded documents.

## User Stories

56. As a test-team member, I want a Review step that shows, per file, how the XML differs from what I uploaded, so that I can check my edits before export.
57. As a test-team member, I want to go back from Review to editing, so that I can fix what I find.
58. As a test-team member, I want Review to list files without changes as unchanged, so that I know they export as uploaded.

## Implementation Decisions

- Review compares against the uploaded documents, so it shows the sum of all edits. If a diff against the previous Review turns out to be useful, it can be added later.
- Review does not show SegmentProfiles inserted or removed in the editor.
