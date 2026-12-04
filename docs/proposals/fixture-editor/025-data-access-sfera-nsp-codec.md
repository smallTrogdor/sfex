# 025 — `workspace/data-access/sfera-nsp-codec`

Part of `README.md`. Blocked by 010. Blocks 030, 040.

## Context

Most DAS-Client journey classes have no direct SFERA element. They are
encoded as `NetworkSpecificParameter` under one of three envelopes:

- `NetworkSpecificPoint` inside `SP_Points` (e.g. curve points).
- `TAF_TAP_Location_NSP` inside `SP_Areas` (e.g. station speeds, line
  footnotes, departure auth).
- `JP_ContextInformation_NSPs` inside a `SegmentProfileReference` (e.g.
  VPro advised speeds, operational indications).

Each row has a `teltsi_Company`, an `NSP_GroupName`, and a list of
`<NetworkSpecificParameter name=".." value=".."/>`. Some values are
primitive (`speed=120`); some are xml-in-a-string blobs the DAS-Client
parses on its side (`xmlCurveSpeed`, `xmlStationSpeed`, `xmlLineFootNotes`,
`xmlOPFootNotes`, `xmlNewLineSpeedOP`). The projector and the reverse
projector both need to translate between these NSP shapes and the
fixture domain, in the same direction-agnostic way. We factor that out
so neither projector grows a hidden second schema.

## Scope

- New `sfera-nsp-codec.ts` in `workspace/data-access/` exposing a
  registry of codec rows. Each row covers one `NSP_GroupName` under one
  envelope and provides:
  - `envelope`: `'NetworkSpecificPoint' | 'TAF_TAP_Location_NSP' |
    'JP_ContextInformation_NSPs'`
  - `groupName`: `string` (e.g. `curvePoint`)
  - `encode(fixtureEntry): OpaqueXmlElement` returning the NSP envelope
    with the right parameter list.
  - `decode(envelope): FixtureEntry | undefined` returning the fixture
    entry if the envelope matches, `undefined` otherwise so a caller
    can try the next row.
- First-slice codec rows:
  - `curvePoint` (NetworkSpecificPoint) ↔ `CurvePointEntry`
    - encodes `curvePointType`, `curveType`, and `xmlCurveSpeed` (the
      embedded `<curveSpeed><speeds><v trainSeries= speed=/></speeds></curveSpeed>`
      blob) for `CurvePointType.begin` entries.
    - encodes only `curvePointType=end` for end markers.
  - Opaque-NSP envelope: a fall-through codec that keeps any NSP whose
    `NSP_GroupName` has no matching row as an `opaqueNsp` entry on the
    enclosing fixture scope (service point for `TAF_TAP_Location_NSP`,
    SPR for `JP_ContextInformation_NSPs`, timeline position for
    `NetworkSpecificPoint`). This is how unknown NSPs round-trip
    byte-safely.
- xml-in-string helpers: small `encodeXmlString(doc)` /
  `decodeXmlString(value)` utilities so a codec row that produces an
  `xml*` value can emit canonical, normalised XML (same whitespace rules
  as the main SFERA serialiser) and parse it back. The utilities use
  the existing DOMParser (allowed in data-access).
- Registry lookup: `encodeFixtureEntry(entry): OpaqueXmlElement` and
  `decodeNspEnvelope(element): { kind, value }` are the only public
  entry points; adding a new codec row never changes a caller.

## Out of scope

- No further codec rows beyond `curvePoint` and the opaque fallback in
  the MVP. Follow-up tickets add rows for `stationSpeed`, `newLineSpeed`,
  `departureAuth`, `lineFootNotes`, `oPFootNotes`, `VProData`,
  `operationalIndication`, each tied to its DAS-Client class.
- No validation of the xml-in-string content. We parse it, round-trip
  it, and hand the resulting tree to the fixture domain unchanged.

## Acceptance criteria

- Pure TypeScript in `data-access`; no Angular, no signals.
- Codec rows live in a single array export so coverage is readable at
  a glance; adding a row is a local change.
- Round-trip test on a curve-point NSP taken verbatim from the
  `1513_OL_ZUE` `SFERA_SP_1513_1_Olten.xml` file: decoding the NSP into
  a `CurvePointEntry` and re-encoding it produces byte-identical XML on
  the part the codec touches.
- Opaque-NSP round-trip test on `stationSpeed` (not yet modelled):
  decode → encode produces byte-identical XML.
- `.spec.ts` covers at least: `curvePoint` begin + end pairing, the
  xml-in-string codec round-trips a sample `xmlCurveSpeed` value, the
  opaque fallback preserves attribute order on the parameters.
- Sheriff accepts the module placement; no new barrels.
