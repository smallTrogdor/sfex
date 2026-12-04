# 010 — `workspace/domain/fixture` model

Part of `README.md`. Blocks 020, 025, 030, 040, 060.

## Context

The DAS-Client's own authoring unit is a `Journey` holding one flat,
totally ordered `data: BaseData[]` plus a `Metadata`. SFERA is a shape
the client reads from, not how it thinks. The fixture model mirrors the
DAS-Client vocabulary 1:1 so authors stop thinking in SP/TC/JP
scaffolding.

The flat timeline is still the author's primary view. The projector
(ticket 030) decides how the timeline becomes SFERA — in particular, it
groups each run of intermediate points under the preceding service
point's SegmentProfile, following the shape of the `1513_OL_ZUE`
reference fixture (one SP per service point).

## Scope

New pure-TypeScript types in `workspace/domain/` next to the existing
`journey.ts`:

- `FixtureJourney`:
  - `trainConfig: TrainConfig`
  - `timeline: TimelinePoint[]` (one ordered list; `order` is derived
    from position)
  - `segments: TimelineSegment[]`
- `TrainConfig`:
  - `trainIdentification` (OTN: `{ company, operationalTrainNumber,
    startDate }`, matching the reference fixture's `OTN_ID` block, plus
    optional TAF/TAP block for future use)
  - `brakeSeries: { trainSeries, brakedWeightPercentage }` (maps to
    SFERA `TC_Features.trainCategoryCode` +
    `TC_Features.brakedWeightPercentage` — see the `1513_OL_ZUE` TC
    file)
  - `availableBrakeSeries: BrakeSeriesDefinition[]`
  - journey-wide `trainLength?`, `trainWeight?`, `trainMaxSpeed?`
    (map to `TC_Features` attributes of the same name)
  - `ruId?` (maps to `TC_RU_ID` content, e.g. `1285`)
  - `versions: { segmentProfile: { major, minor },
      trainCharacteristics: { major, minor } }`
- `TimelinePoint = ServicePointEntry | SignalEntry | BaliseEntry |
  SpeedChangeEntry | CurvePointEntry | ProtectionSectionEntry |
  KilometreReferenceEntry`
  - every entry has `kilometre: number[]` and an optional
    `modification?: { type, date }`
  - kind-specific fields mirror the Dart class; every new field cites
    the Dart field it came from in a short JSDoc
  - `KilometreReferenceEntry` has no Dart class on its own but
    corresponds to SFERA `KilometreReferencePoint` under
    `SP_ContextInformation`; we treat it as a timeline point because
    the reference fixture places many of them per SP and the author
    needs to edit them inline
- `TimelineSegment = AdditionalSpeedRestrictionSegment |
  BracketStationSegment`
  - stored as `{ kind, startPointId, endPointId, …fields }`; the store
    resolves ids back to `order` on projection
- `TimelinePointId` is a branded string. The store generates ids so
  segments refer to points stably across reorders.
- Pure helpers:
  - `createEmptyFixture()`
  - `derivePointOrder(timeline, id)`
  - `splitTimelineByServicePoint(timeline)` returning a list of
    `{ servicePoint, intermediates }` groups — this is the shape the
    projector needs and is the right place to codify the "one SP per
    service point" rule.
  - `bracketStationGroupsOf(timeline)` and
    `levelCrossingGroupsOf(timeline)` (even though LevelCrossing is
    out of scope for the MVP, codifying "grouping emerges" now avoids a
    retrofit later)
  - `deterministicSegmentProfileId(trainConfig, servicePoint,
    oneBasedIndex)`: returns
    `${operationalTrainNumber}_${index}_${abbreviation}`, matching
    `1513_1_Olten` from the reference fixture.
  - `deterministicTrainCharacteristicsId(trainConfig)`: returns
    `${operationalTrainNumber}_1`, matching `1513_1`.

## Out of scope

- No projection logic. That lives in 030/040.
- No commands. That lives in 020.
- No NSP vocabulary — the codec in 025 owns that, so adding another NSP
  group never changes the domain types.
- No LevelCrossing, StationProperty, DecisiveGradient, FootNote, or any
  other DAS-Client class outside the MVP seven point kinds and two
  segment kinds.

## Acceptance criteria

- Zero external package imports (`domain` rule).
- Every point-kind type is discriminated by a readonly string literal;
  exhaustiveness checks compile without `as` casts.
- Deterministic-id helpers are pure and documented with the exact
  format (see umbrella `README.md`). A doctest-style example references
  the `1513_OL_ZUE` service points.
- `splitTimelineByServicePoint` is total: a timeline that starts with
  intermediate points before any service point returns a leading group
  with `servicePoint: null`, which the projector handles explicitly
  rather than throwing.
- Colocated `.spec.ts` covers `createEmptyFixture`, the two grouping
  helpers (on a hand-written timeline), `splitTimelineByServicePoint`
  on a leading-intermediates edge case, and the deterministic-id
  helpers.
- Sheriff accepts the module placement; no new barrels.
