# 020 — `workspace/data-access/fixture-store`

Part of `README.md`. Blocked by 010. Blocks 030, 040, 050, 060, 070, 080.

## Context

The fixture editor needs one owner of the current `FixtureJourney`, with
intention-revealing commands. Mirrors the existing `WorkspaceStore` in
shape and provider lifetime. Does **not** replace `WorkspaceStore`; the
Advanced view keeps using it.

## Scope

- New `FixtureStore` signal-based service in `workspace/data-access/`.
- Readonly signals:
  - `trainConfig`, `timeline`, `segments`
  - derived: `timelineById` (map id → point), `orderedTimeline`
    (points in list order, with computed `order`)
- Commands:
  - **Train config**: `updateTrainConfig(patch)`,
    `addAvailableBrakeSeries(bs)`, `removeAvailableBrakeSeries(index)`
  - **Timeline**: `addTimelinePoint(point)`, `updateTimelinePoint(id, patch)`,
    `removeTimelinePoint(id)`, `moveTimelinePoint(id, delta)`,
    `reorderTimelinePoint(id, newIndex)`
  - **Segments**: `addSegment(segment)`, `updateSegment(index, patch)`,
    `removeSegment(index)`
  - **Import path**: `replaceFixture(fixture)`
- Delete guards:
  - Removing a timeline point throws a typed `SegmentReferencesPointError`
    when any segment references it as `startPointId` or `endPointId`.
  - Removing a service point throws when no other service point remains
    between a segment's endpoints that still needs a SegmentProfile
    boundary (only applies once projection is wired; the store exposes
    a `pointIsReferenced(id)` selector that the feature uses to disable
    delete).
- Provided at the fixture page boundary (ticket 080), not
  `providedIn: 'root'`.

## Out of scope

- No projection to SFERA. That lives in 030.
- No cross-store synchronisation with `WorkspaceStore`. The shell owns
  that in 080.

## Acceptance criteria

- All writable signals are private. Public signals are readonly, and
  commands always produce new array/object instances (same invariant
  as `WorkspaceStore`).
- Point ids are generated inside the store; callers pass `point` without
  an id and the store returns it on `addTimelinePoint`.
- Colocated `.spec.ts` covers every command, the delete guard, and
  reorder stability (segment ids remain valid across reorders).
- Sheriff accepts the module placement.
