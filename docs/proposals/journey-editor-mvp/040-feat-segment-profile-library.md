# 040 — `workspace/feat/segment-profile-library`

Part of `README.md`. Blocked by 010 and 020. Blocks 060.

## Context

A journey owns its SP definitions. Users need to see them at a glance,
edit the identifying fields, and delete the ones that aren't referenced.
The POC used free-text names and a decorative card grid; the real view is
a dense table.

## Scope

- Feature component renders an `sbb-table-wrapper` with one row per SP:
  - columns: SP_ID, SP_VersionMajor, SP_VersionMinor, SP_Name,
    SP_Length (m), reference count, row actions (edit, delete).
  - edit opens an inline row editor; no modal for the MVP.
  - delete disabled when `referenceCount > 0`, with a tooltip explaining why.
- "Add Segment Profile" is a single primary button that appends a row in
  edit mode. No separate form card.
- Empty state is one line + the add button.

## Out of scope

- SP_Points, SP_Areas, SP_Characteristics, SP_ContextInformation,
  SP_NextSP, SP_Status, geo attributes. Those live behind "Edit details"
  in a future ticket; the MVP covers identity, naming, and length only.

## Acceptance criteria

- No imports of sibling features or deep imports from data-access.
- Row actions keyboard-reachable; focus returns to the edited row after save.
- `.spec.ts` covers add, edit, delete-when-referenced, delete-when-free.
- Lean: no helper paragraphs inside the tab content.
