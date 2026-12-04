# 080 — `workspace/feat/import`

Part of `README.md`. Blocked by 070.

## Context

SFERA ships multiple files per journey. The user drops a `.zip` or
picks several `.xml` files; the feature classifies each file by its
root element and loads it through the adapter.

## Scope

- Primary trigger in the shell top bar ("Import"). Behind it:
  - an `sbb-file-selector` accepting `.xml` (multiple) and `.zip`,
  - a drag-and-drop zone covering the workspace viewport when a file is
    dragged over it.
- `.zip` handling uses `fflate` (pinned exact version; one new runtime
  dep for the whole MVP). Unknown or malformed files surface as a toast
  and are skipped — never silently.
- After classification:
  - exactly one `JourneyProfile` message is required; otherwise reject,
  - any number of `SegmentProfile` and `TrainCharacteristics` messages,
  - duplicates by `(id, versionMajor, versionMinor)` are rejected with a
    clear message naming the duplicates.
- Importing replaces the in-memory journey (store command
  `replaceJourney`). No merge for the MVP.

## Out of scope

- Multi-journey comparison or history.
- Resolving references across workspaces.

## Acceptance criteria

- Keyboard-reachable entry point (not drag-only).
- Error surfaces are consistent: toasts for action-level problems, status
  bar remains the source of truth for document health after a successful
  load.
- `.spec.ts` covers: happy path (zip + loose xml), missing JP, duplicate
  SP, unknown root element.
