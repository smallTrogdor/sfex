# 050 — `workspace/feat/train-characteristics-library`

Part of `README.md`. Blocked by 010 and 020. Blocks 060.

## Context

Same pattern as 040, for TC definitions. Separate ticket so the two
features stay independent and reviewable on their own.

## Scope

- Feature component renders an `sbb-table-wrapper` with one row per TC:
  - columns: TC_ID, TC_VersionMajor, TC_VersionMinor, datePublished,
    reference count (how many TrainCharacteristicsRef instances point at
    this TC), row actions.
  - edit as inline row editor.
  - delete disabled when `referenceCount > 0`.
- "Add Train Characteristics" primary button appends an edit-mode row.
- Empty state is one line.

## Out of scope

- TC_Features (traction force curves, braking force curves, axle load
  speed profile, etc.). Future ticket. MVP covers identity and version
  only; the XML adapter must still round-trip the full `TC_Features`
  element it loaded, untouched.

## Acceptance criteria

- Same as 040, plus: round-trip test that editing the identity fields of
  a TC parsed from XML does not drop the untouched `TC_Features` payload.
- `.spec.ts` covers add, edit, delete-when-referenced, delete-when-free.
