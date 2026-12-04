# 040 — `data-access/sfera-reverse-projection` (SFERA → fixture)

Part of `README.md`. Blocked by 010 and 025. Blocks 090.

## Context

Importing a SFERA bundle must land in the fixture shape so the author can
keep editing in the DAS-Client vocabulary. SFERA shapes that do not fit
surface a specific warning and the bundle opens in the Advanced view
untouched.

The fit criteria below are read directly from the `1513_OL_ZUE`
reference fixture (see umbrella `README.md` → "Reference fixture").

## Scope

- New `reverseProjectSferaToFixture(journey): ReverseProjectionResult`
  pure function.
- Result shape: discriminated union
  - `{ outcome: 'fixture', fixture, warnings }` when projection
    succeeded, with per-element warnings for anything the fixture
    flattened or dropped from the editor view.
  - `{ outcome: 'advanced-only', reason, journey }` when the SFERA
    shape does not fit.
- Fit criteria (all required for `outcome: 'fixture'`):
  - every `SegmentProfileReference` targets exactly one SegmentProfile
    in the journey's library.
  - the number of SegmentProfiles equals the number of
    SegmentProfileReferences, and each SP's station block in `SP_Areas`
    identifies exactly one service point.
  - there is exactly one `TrainCharacteristicsRef` in the whole
    JourneyProfile, it sits on the first SegmentProfileReference, and
    its `location` is `0`.
  - the train characteristics library has exactly one TC and its
    `TC_ID` matches the TCRef.
  - every `NetworkSpecificPoint` inside an SP either has a codec row
    (ticket 025) or round-trips through the opaque-NSP envelope — never
    throws.
- Warnings (`outcome: 'fixture'` with warnings): SFERA elements that
  the fixture flattens into opaque metadata (`TimingPointConstraints`
  attributes beyond what the fixture authors directly,
  `DecisiveGradientArea`, `CommunicationNetwork`, `ContactList`, etc.)
  are reported per-element so the author can decide whether to keep
  editing in fixture mode or switch to Advanced.
- Uses the existing SFERA parsers in `workspace/data-access` plus the
  NSP codec from 025. Translates each SP's content into intermediate
  timeline points placed after that SP's service-point entry, in the
  order they appear in `SP_Points` (by `location` ascending).
- Explicit rejection reasons for `advanced-only`:
  - `TCRefNotOnFirstSpr`
  - `MultipleTrainCharacteristics`
  - `SpWithoutServicePoint`
  - `UnresolvedSpReference`
  - `UnexpectedJpChildren` (AlternativeItinerary, etc.)
  Each reason carries the offending element's identifier for the
  shell's notification.

## Out of scope

- No merging. A reverse projection replaces the fixture wholesale.
- No partial import: if one SP file is malformed, the whole operation
  returns `advanced-only` with the parse error attached.
- No event-payload handling. The caller (ticket 090) filters
  `G2B_EventPayload` files before invoking this function.

## Acceptance criteria

- Pure function in `data-access`.
- Round-trip test: for a fixture `F`, `reverseProject(project(F))` is
  shape-equal to `F` on every fixture field, with no warnings.
- Golden reverse test: parsing the real `1513_OL_ZUE` bundle resolves
  to `outcome: 'fixture'` with:
  - 20 service-point entries in Olten → Zürich HB order
  - curve-point entries decoded through the codec
  - warnings covering the station-scoped NSPs we don't yet model
    (`stationSpeed`, `newLineSpeed`, `departureAuth`, `lineFootNotes`,
    `oPFootNotes`, `VProData`, `operationalIndication`)
- Negative round-trips: hand-crafted SFERA with a cross-interval TCRef,
  a TCRef not at `location="0"`, or two TCs each resolves to
  `advanced-only` with the matching reason.
- `.spec.ts` covers all three outcomes plus the warning paths.
