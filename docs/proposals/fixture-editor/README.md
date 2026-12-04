# DAS-Client fixture editor

Umbrella for a second pass on the SFEX editor. The first umbrella
(`journey-editor-mvp`) builds a SFERA-shaped editor. This one builds
a **fixture editor** on top of it: the author thinks in DAS-Client
vocabulary (train configuration + a timeline of service points and
intermediate points + range segments), and SFEX projects that into
realistic SFERA on export.

Reads from and depends on the completed `journey-editor-mvp` tickets:
the WorkspaceStore, the SFERA adapter, the lint runner, the import/export
features, and the three-tab shell stay as the **Advanced view** for cases
the fixture model does not cover cleanly.

## Reference fixture

We validate the model and both projectors against the real DAS-Client
mock fixture `1513_OL_ZUE` from
`SchweizerischeBundesbahnen/DAS/sfera_mock/.../static_sfera_resources/1513_OL_ZUE`.
It contains:

- one `SFERA_JP_1513.xml` with 20 `SegmentProfileReference` entries, one
  per service point from Olten to Zürich HB, in journey order.
- 20 `SFERA_SP_1513_<n>_<StationName>.xml` files — **one SegmentProfile
  per service point**. Each SP owns a chunk of track around that station
  with `SP_Length`, internal signals, curve-point NSPs, kilometre
  references, and the station block (TAF_TAP_Location) inside `SP_Areas`.
- one `SFERA_TC_1513_1.xml` holding the train configuration via
  `TC_Features` (trainCategoryCode, brakedWeightPercentage, trainLength,
  trainMaxSpeed).
- a stream of `SFERA_Event_1513_*.xml` files that are `G2B_EventPayload`
  (position + delay). These are **runtime events for the mock server**,
  not part of the journey definition.

Shape rules we read from this fixture, and that the projector must
match:

- **One SegmentProfile per service point.** Not per interval. Each SP is
  named for the station it contains and holds the signals / curves / NSP
  points leading into and inside that station.
- **One TrainCharacteristicsRef on the first SPR.** The TCRef sits on
  the first SegmentProfileReference at `location="0"` and carries the
  TC identity. It is not repeated per SPR.
- **DAS-specific concepts are NSP.** Most DAS-Client journey classes do
  not have a direct SFERA element. They are encoded as:
  - `NetworkSpecificPoint` with an `NSP_GroupName` (e.g. `curvePoint`),
  - `JP_ContextInformation_NSPs` with an `NSP_GroupName` (e.g.
    `VProData`, `operationalIndication`),
  - `TAF_TAP_Location_NSP` with an `NSP_GroupName` (e.g. `stationSpeed`,
    `newLineSpeed`, `departureAuth`, `lineFootNotes`, `oPFootNotes`),
  - or an `xml*` NetworkSpecificParameter whose value is an embedded
    xml-in-a-string blob the DAS-Client parses on its side.
- **Event payloads are out of scope.** The fixture editor imports and
  exports JP + SP + TC only. Event files are skipped on import with a
  `skipped` notification, never generated on export, and surface as a
  single notification counter in the status bar.

## Goal

Make it feel as easy to build a DAS-Client test fixture as it is to write
one by hand against the Dart models. The author:

1. fills a short train-configuration form (TrainIdentification,
   BrakeSeries, journey-wide length/weight/max speed),
2. lists the **service points** along the journey in order; each service
   point owns the intermediate points (signals, curves, NSP points,
   kilometre references) that sit on its SegmentProfile,
3. attaches range segments (ASR, bracket station) by picking a start and
   end point from the timeline,
4. presses Export; SFEX writes conformant SFERA XML the DAS-Client can
   consume.

Reverse projection reads SFERA back into the fixture shape. SFERA shapes
that do not fit (odd SP boundaries, TCRef not on the first SPR, elements
outside the fixture scope) surface a warning and open in the Advanced
view, with no data loss.

## Scope decisions (settled)

- **Timeline is the source of truth.** The projector derives SFERA; the
  store does not hold two parallel representations. Round-trip is
  shape-stable on fixture-modelled fields and byte-stable on opaque
  SFERA payload (geo attrs, TC_Features internals, SP_Areas or NSP
  values that the fixture does not model).
- **One SegmentProfile per service point.** The service points the
  author lists in order become the SPs, in order. Intermediate timeline
  points attach to the preceding service point's SP as `SP_Points`
  (signals, NSP points) or `SP_ContextInformation`
  (kilometre references).
- **One TCRef on the first SPR.** The projector emits exactly one
  `TrainCharacteristicsRef` on the first SegmentProfileReference at
  `location="0"`. Per-interval overrides are out of scope for the MVP;
  the reverse projector refuses (advanced-only) if it encounters more.
- **Deterministic identifiers.** SP and TC IDs are derived from the
  fixture content so two authors exporting the same fixture produce
  byte-identical SFERA.
  - SP_ID: `${trainIdentification.operationalTrainNumber}_${index}_${servicePoint.abbreviation}`,
    matching the `1513_1_Olten` shape of the reference fixture. `index`
    is 1-based and increments in journey order. Repeated abbreviations
    are disambiguated by the index.
  - SP_VersionMajor / SP_VersionMinor: default `3` / `0`; the train
    config exposes a knob to bump them per fixture.
  - TC_ID: `${trainIdentification.operationalTrainNumber}_1`, again
    matching the `1513_1` shape.
  - TC_VersionMajor / TC_VersionMinor: default `1` / `0`.
- **Grouped points emerge.** `LevelCrossingGroup`, `BracketStation`
  grouping, `SupervisedLevelCrossingGroup`, and `GroupedJourneyPoint`
  are derived from the flat timeline plus the metadata the fixture
  already carries. The author never adds a "grouped point" directly.
- **NSP codec is a first-class concern.** Translating between DAS-Client
  journey classes and SFERA NSPs lives in one place (ticket 025); the
  projector and reverse projector both delegate to it. Unknown
  NSP_GroupNames round-trip verbatim through an opaque NSP envelope.
- **Validation layering.** `sfex-lint` stays the authoritative XSD
  validator; it runs on the projected SFERA, not on the fixture. A new
  thin fixture-level validator catches issues that cannot survive
  projection (service points without a kilometrage or abbreviation, ASR
  range that contains no points, deterministic-id collisions). Both
  feed the same status bar.
- **No new runtime dependency.** `fflate` stays the only non-trivial dep
  the client ships.

## Definition of done applied to every feature ticket

Inherits the DoD from `journey-editor-mvp/README.md`. In addition:

- Fixture features never reach for `SegmentProfile` /
  `TrainCharacteristics` / `JourneyProfile` directly. They go through
  `FixtureStore` commands.
- The Advanced view keeps working: switching to it from a fixture state
  shows the projected SFERA, and switching back preserves fixture-side
  edits that happened in the meantime.
- Every new timeline kind maps 1:1 to one Dart class under
  `das_client/sfera/lib/src/model/journey/`. New fields on the fixture
  type reference the Dart field they came from in a short code comment.
- Every new NSP-codec row cites the `NSP_GroupName` it handles and the
  reference fixture file that exercises it.

## First slice (MVP)

Covers the six most common journey-point kinds and two segment kinds:

- Points: `ServicePoint`, `Signal`, `Balise`, `SpeedChange`, `CurvePoint`,
  `ProtectionSection`.
- Segments: `AdditionalSpeedRestriction`, `BracketStationSegment`.
- Metadata: TrainIdentification (OTN), BrakeSeries, availableBrakeSeries,
  journey-wide trainLength / trainWeight / trainMaxSpeed.
- NSP codec rows (first slice):
  - `curvePoint` (NetworkSpecificPoint) ↔ `CurvePointEntry`
  - `KilometreReferencePoint` (first-class SP child, not NSP but
    co-owned by the codec since it's SP-scoped point data) ↔
    `KilometreReferenceEntry` (intermediate timeline point)
  - plus the opaque-NSP envelope so any other NSP_GroupName round-trips.

Everything else (`LevelCrossing(Group)`, `StationProperty`,
`DecisiveGradient`, `OperationalIndication`, `FootNote`, `RadioContactList`,
`CommunicationNetworkChange`, `SuspiciousSegment`,
`NonStandardTrackEquipmentSegment`, `DepartureAuthorization`, advised
speeds, short-term changes, switchback, event payloads) is out of scope
for the MVP and goes in follow-up umbrellas, one Dart class at a time.

## Child tickets

| # | Ticket | Blocks |
|---|--------|--------|
| 010 | `domain/fixture` model | 020, 025, 030, 040, 060, 070 |
| 020 | `data-access/fixture-store` | 030, 040, 050, 060, 070, 080 |
| 025 | `data-access/sfera-nsp-codec` | 030, 040 |
| 030 | `data-access/sfera-projection` (fixture → SFERA) | 090 |
| 040 | `data-access/sfera-reverse-projection` (SFERA → fixture) | 090 |
| 050 | `feat/train-config` | 080 |
| 060 | `feat/timeline-editor` (six point kinds) | 080 |
| 070 | `feat/segments-editor` (ASR, bracket station) | 080 |
| 080 | `shell/fixture-page` with Advanced-view toggle | 090 |
| 090 | wire import/export through the projector | — |
