# 060 — `workspace/feat/timeline-editor`

Part of `README.md`. Blocked by 010 and 020. Blocks 080.

## Context

Default editing surface for the fixture. One ordered list of journey
points; the author never types `order`. Six point kinds in the MVP:
ServicePoint, Signal, Balise, SpeedChange, CurvePoint, ProtectionSection.

## Scope

- Single scrollable list, one row per timeline point:
  - column 1: kilometrage (editable inline)
  - column 2: kind icon + short label
  - column 3: one-line summary of kind-specific fields (e.g. for a
    ServicePoint: name · abbreviation · mandatoryStop ? "stop" : "" · …)
  - column 4: row actions (expand editor, reorder, delete)
- "Add point" is a single primary button at the bottom. It opens a type
  picker (segmented control), then appends an edit-mode row of that kind.
- Per-kind editors live in `ui/<kind>-editor/`:
  - `service-point-editor`: name, abbreviation, locationCode,
    mandatoryStop, isStop, isStation, isAdditional,
    arrivalDepartureTime, trackGroup
  - `signal-editor`: visualIdentifier, functions (checkbox group over
    the Dart `SignalFunction` enum)
  - `balise-editor`: identifier, amountLevelCrossings
  - `speed-change-editor`: text
  - `curve-point-editor`: curvePointType, curveType, text, comment
  - `protection-section-editor`: isOptional, isLong
- Reorder with `Alt+ArrowUp/Down`, by mini-buttons, and by drag.
  Reorder-stable: segment references survive reorders because the store
  keys segments by point id.
- Delete disabled when `FixtureStore.pointIsReferenced(id)`; the tooltip
  explains why (same pattern as the SP library's delete guard).
- Empty state: one-liner + "Add first point" primary button.

## Out of scope

- LevelCrossing, FootNote anchors, StationProperty, DepartureAuthorization,
  DecisiveGradient. Future tickets.
- Grouping UI: `BracketStation` grouping, `LevelCrossingGroup` rendering
  — the renderer derives those from the flat timeline, no author action.

## Acceptance criteria

- No imports of sibling features; no deep imports.
- Keyboard-only edit flow completes without the mouse, including add,
  edit, reorder, delete.
- Each per-kind editor is a feature-private UI module with its own
  `index.ts`; the feature's public API exports only the top-level
  `TimelineEditor` component.
- `.spec.ts` covers: appending each of the six kinds, editing each
  kind's identifying field, reordering a point, deleting a free point,
  disabled delete for a referenced point.
- Lean: no decorative cards, no instructional paragraphs.
