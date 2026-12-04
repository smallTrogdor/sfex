# 060 — `workspace/feat/route-editor`

Part of `README.md`. Blocked by 010, 020, 040, 050.

## Context

This is the central editing surface: the ordered list of
`SegmentProfileReference`s that makes up a `JourneyProfile`. Unlike the
POC, each SPR can carry **multiple** `TrainCharacteristicsRef`s
(`maxOccurs="unbounded"` in the XSD), each anchored to a location or a
`TimingPointZoneReference`.

## Scope

- Ordered list, one compact row per SPR:
  - target SP (select from the library, shows ID + version),
  - SP_Direction,
  - inline count of attached TCRefs with an expand affordance.
- Expanded SPR reveals its TCRef list:
  - rows of (target TC, location or TimingPointZoneReference,
    optional overrides: trainLength, trainWeight, trainMaxSpeed).
  - add / remove / reorder TCRefs.
- Reorder SPRs by `Alt+ArrowUp/Down` and by mini-buttons. Remove with
  `Delete` when the row is focused and no inline editor is active.
- Empty-JP state: single primary button "Start a Journey Profile" that
  creates an empty JP; otherwise the "No Journey Profile loaded" state
  sits in the shell top bar.

## Out of scope

- TemporaryConstraints, TemporarySignalConstraints, TimingPointConstraints,
  ChangeReason, JP_ContextInformation, AlternativeItinerary,
  teltsi_InterruptionPoint. All of those round-trip through the adapter
  untouched; later tickets edit them.

## Acceptance criteria

- Reorder, add, remove commands flow through store commands from 010.
- `.spec.ts` covers: appending an SPR, changing its target, adding a
  TCRef, removing a TCRef, reordering SPRs, and the "edited SPR preserves
  untouched child elements it was loaded with" round-trip.
- Keyboard-only edit flow completes without reaching for the mouse.
- Visual density matches a tool, not a demo: no decorative cards,
  no instructional paragraphs.
