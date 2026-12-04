# 070 — `workspace/feat/segments-editor`

Part of `README.md`. Blocked by 010 and 020. Blocks 080.

## Context

Range-shaped data (ASR, bracket station, and later NSP track equipment,
local regulation, level-crossing groups, suspicious segments). The
author picks a start and an end point from the timeline; the editor
never asks for an integer `order` or a kilometre range by hand.

## Scope

- Feature component renders two sub-sections, each a dense list:
  - **Additional Speed Restrictions**: one row per ASR with columns for
    start point, end point, speed (int), reason (localised string pair),
    restrictionFrom / restrictionUntil timestamps.
  - **Bracket Stations**: one row per bracket segment with columns for
    main station (country code + primary code + abbreviation), start
    point, end point.
- Range editor pattern:
  - start / end are combo-boxes populated from the fixture's timeline
    points in order; each option shows the kilometrage + short label so
    the author can tell duplicates apart.
  - the editor validates start-before-end and refuses to save otherwise.
- All edits through `FixtureStore` commands.
- Empty state is a one-line description + "Add ASR" / "Add bracket
  station" primary button.

## Out of scope

- `NonStandardTrackEquipmentSegment`, `LocalRegulationSection`,
  `SuspiciousSegment`, `LevelCrossingGroup`. Future tickets, one per
  Dart class.
- The projector consequences (what SFERA elements a segment becomes)
  belong to ticket 030; this feature only drives the fixture shape.

## Acceptance criteria

- No imports of sibling features; no deep imports.
- The combo-boxes list only timeline points that currently exist; a
  reorder updates the options without losing the segment's `startPointId`
  / `endPointId`.
- `.spec.ts` covers: add ASR between two service points, edit ASR speed,
  delete ASR, refuse end-before-start, add bracket-station segment, and
  the "options update after reorder" case.
- Lean: no instructional paragraphs.
