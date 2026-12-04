# 030 — `data-access/sfera-projection` (fixture → SFERA)

Part of `README.md`. Blocked by 010 and 025. Blocks 090.

## Context

The projector converts a `FixtureJourney` into the three SFERA documents
(one `JourneyProfile`, N `SegmentProfile`s, one `TrainCharacteristics`)
the existing SFERA adapter can serialise. Keeps SFERA an implementation
detail of export; keeps the fixture editor free of XSD vocabulary.

The shape follows the `1513_OL_ZUE` reference fixture (see umbrella
`README.md` → "Reference fixture").

## Scope

- New `projectFixtureToSfera(fixture): ProjectedSfera` pure function.
- SFERA shape the projector emits:
  - **One SegmentProfile per service point.** The author's ordered list
    of service points becomes the SP list, in the same order. Each SP's
    `SP_Length` is the sum of the intermediate points' kilometre deltas
    inside it, taken from the author's data.
  - **Intermediate points attach to the preceding service point.**
    Signals, Balises, SpeedChanges, CurvePoints, ProtectionSections,
    and KilometreReferences all live inside the SP that belongs to the
    service point they follow. Leading-intermediate points (before the
    first service point) resolve to a fixture-level error that the
    fixture validator surfaces before export.
  - **`SP_Points` vs `SP_ContextInformation`.** Signals and
    NetworkSpecificPoint children (from the NSP codec in 025) go under
    `SP_Points`. KilometreReferencePoints go under
    `SP_ContextInformation` (matching the reference fixture).
  - **`SP_Areas` carries the station block.** For each service point,
    one `TAF_TAP_Location` with `TAF_TAP_LocationIdent` built from
    `countryCode`, `locationCode`, and `name`. Unmodelled station-scoped
    NSPs round-trip through the opaque-NSP codec.
  - **`JourneyProfile`:** `TrainIdentification` built from the
    `TrainConfig.trainIdentification.otn` block. One
    `SegmentProfileReference` per SP, in journey order. The **first**
    SPR carries one `TrainCharacteristicsRef` at `location="0"` with
    the deterministic TC id, matching the reference fixture. No TCRef
    on subsequent SPRs.
  - **`TrainCharacteristics`:** deterministic `TC_ID`, `TC_RU_ID` from
    `TrainConfig.ruId`, `TC_Features` with `trainCategoryCode`,
    `brakedWeightPercentage`, `trainLength`, `trainMaxSpeed`.
- Segments project as:
  - `AdditionalSpeedRestrictionSegment`: one `TemporaryConstraints` on
    every SPR the ASR intersects, with `startLocation` / `endLocation`
    / `startEndQualifier` taken from the referenced points' kilometrages
    within the SP.
  - `BracketStationSegment`: a `JP_ContextInformation` block on the
    covered service points' SPRs recording the bracket-main-station
    pair. (The DAS-Client's bracket-station view emerges from this on
    the client side; the projector only produces the SFERA input.)
- Deterministic ordering: the output is a function of the fixture only;
  identical fixtures produce byte-identical SFERA. Attribute order and
  whitespace follow the existing SFERA serialiser.

## Out of scope

- No SP_NextSP, SP_Status, SP_Gauge, SP_Altitude, geo attributes. These
  remain on the opaque payload the Advanced view edits.
- No `General_JP_Information`, `AlternativeItinerary`, or
  `teltsi_InterruptionPoint`.
- No per-interval TrainCharacteristicsRef overrides.
- No event payloads (G2B_EventPayload).
- No worker. Projection runs on the main thread.

## Acceptance criteria

- Pure function in `data-access`: no Angular, no browser globals, no
  signals.
- Delegates all NSP encoding to the codec in ticket 025.
- Output type: `{ journeyProfile, segmentProfiles, trainCharacteristics
  }` typed against the existing `workspace/domain` types, so the SFERA
  adapter from the first umbrella serialises them unchanged.
- `.spec.ts` covers:
  - two-service-point journey with no intermediate points
  - service point with intermediate signals, balises, and a
    curve-point pair, matching the first-SP layout of the reference
    fixture
  - ASR that fits inside one SP
  - ASR that spans two SPs
  - deterministic output: shuffling the arrays the test constructs
    produces the same SFERA bytes when the fixture is the same
- Golden test against the reference fixture: a hand-built `FixtureJourney`
  that captures what the fixture editor would author for `1513_OL_ZUE`
  projects to bytes byte-identical to the fields the projector owns,
  with the opaque-NSP codec covering the rest. (Round-trip through 040
  closes the loop.)
- Sheriff passes without exceptions.
