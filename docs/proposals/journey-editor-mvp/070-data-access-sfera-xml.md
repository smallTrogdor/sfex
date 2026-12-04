# 070 — `workspace/data-access/sfera-xml` adapter

Part of `README.md`. Blocks 080 and 090.

## Context

SFERA defines `SegmentProfile`, `TrainCharacteristics`, and
`JourneyProfile` as independent XML messages. Parsing and serialization
are integration concerns; per
`docs/agents/frontend-architecture.md`, they live in `data-access`, not
in `domain`.

## Scope

- Three parsers and three serializers, element names and attribute casing
  taken directly from `SFERA_v3.00.xsd`:
  - `parseSegmentProfile(xml) → SegmentProfile`
  - `parseTrainCharacteristics(xml) → TrainCharacteristics`
  - `parseJourneyProfile(xml) → JourneyProfile`
  - inverse `serialize*` returning XML strings
- The adapter keeps an **opaque payload** on each parsed entity for
  elements the editor does not yet model (e.g. SP_Points, TC_Features,
  TemporaryConstraints). Serializers write the payload back verbatim so
  nothing is dropped.
- Shared helpers for `SegmentProfileIdentification_ComplexType`,
  `TC_Identifier_ComplexType`, `TrainIdentification`.
- The adapter does not call XSD validation. That stays the lint
  component's job (see 071).

## Out of scope

- Streaming. The whole file is read into memory. SFERA documents are
  small enough that this is fine for the MVP.
- Namespaces beyond what the XSD declares (`teltsi`).

## Acceptance criteria

- Round-trip tests for each message type on fixture XMLs placed under
  `workspace/data-access/__fixtures__/sfera/`: parse → serialize →
  byte-equivalent or canonicalized-equivalent output.
- No Angular imports. Pure TypeScript inside `data-access`.
- Fixtures do not reproduce SFERA annotation text in documentation.
