# Timeline editor: semantic rows and correct coordinates

Status: draft for a GitHub issue; not yet published.

## Goal

Show an editable railway journey, rather than a flattened list of XML
containers. Combine fields belonging to the same operational point without
losing the source data needed for valid SFERA export.

This supersedes conflicting UI and coordinate assumptions in
`docs/proposals/fixture-editor/060-feat-timeline-editor.md`.

## Findings in the current implementation

- `sfera-reverse-projection.ts` copies SFERA `location` into `kilometre`.
  These are different coordinates: `location` is a segment-local distance
  in metres; `KM_Reference/@kmRef` is railway kilometrage.
- Service-point information is assembled from the first `TimingPoint` and
  the first `TAF_TAP_Location`, without establishing a matching identity.
- Kilometre references become separate timeline rows, even when they describe
  the service point at the same position.
- Points from `SP_Points` are appended before context-information points.
  XML container order is therefore mistaken for timeline order.
- The visible `#1`, `#2`, etc. is an array position, not a SFERA identifier.
- Projection currently derives segment length from the range of the values
  called kilometres. This is not a valid general way to derive `SP_Length`.

## Proposed behaviour

### 1. Separate position from displayed kilometrage

The editing model must distinguish:

- the owning SegmentProfileReference occurrence;
- local position in metres within its SegmentProfile;
- zero or more railway kilometre references, with their original metadata.

Do not use one numeric array to represent both metres and kilometres.
Keep stable internal point IDs for selection and segment references, but
never expose those IDs as the primary row label.

The main list shows railway kilometrage when it is explicitly known. Show
`—` when it is unknown, not zero and not the local metre offset. The inspector
always exposes the owning segment and local position with explicit units.

Do not infer kilometres as `location / 1000`, or infer local distance from a
difference of railway kilometrages. Do not silently interpolate. A later
interpolation feature must define direction, discontinuities and ambiguity.

Preserve imported `SP_Length`; for newly authored segments, require an
explicit length or a separately specified, valid derivation rule.

### 2. Compose a service-point row

Present these together when their relationship can be established:

- `TimingPoint` identity and position;
- matching `TAF_TAP_Location` identity, name and abbreviation;
- applicable timing constraints from the JourneyProfile occurrence;
- kilometre references at the timing point's local position in the same
  SegmentProfile occurrence.

Use explicit location identities/references for the TimingPoint-to-location
association, not merely the first elements or a coincident position. If the
association is ambiguous, preserve it and expose the ambiguity rather than
silently choosing a location.

A matching kilometre reference appears as the service point's kilometrage,
with its details editable in that point's inspector. It does not create an
additional ordinary row. Multiple values at the same position are retained;
do not average, deduplicate or overwrite them.

References elsewhere along the segment remain independent kilometre-marker
rows. Coincident signals, balises and other operational objects remain
separate points: equal position does not imply equal identity.

Composition is a UI relationship, not a destructive XML merge. Editing a
composed row must write each field back to its correct SFERA structure.

### 3. Order by journey occurrence and local position

Keep SegmentProfileReference occurrence order from the JourneyProfile.
Within each occurrence, interleave modelled points and independent kilometre
markers by their local metre position, regardless of XML container.

Use deterministic, stable tie ordering. Missing or ambiguous positions must
remain visible and must not silently become zero. Do not sort the journey
by railway kilometres: those can decrease, repeat or change discontinuously.

Reordering must not silently change a point's owning segment or local
position. Distinguish list-order edits from position/ownership edits and
make any ownership change explicit. Preserve existing stable-ID references.
Repeated references to the same SegmentProfile must remain distinct journey
occurrences; until supported, keep these journeys in Advanced mode.

### 4. Remove the visible number column

Remove the `#n` prefix and its reserved column from timeline rows. This does
not delete internal IDs or source identifiers.

Suggested row content:

`Railway km | Kind | Name / operational summary | Actions`

Keep selection, inspector editing, reorder controls and delete guards.
Accessible action names should identify the point by kind and name where
possible. Position announcements such as “moved to position 3 of 12” remain
useful to assistive technology; they do not require a visible number column.

## Export correctness: prerequisite

The reported error was reproduced through the actual projector and XML
serializer against the bundled XSD:

`Element 'TrainCharacteristicsRef': This element is not expected. Expected is ( SP_Zone ).`

Two relevant defects exist:

1. The fixture projector does not supply the required `SP_Zone` on generated
   SegmentProfileReferences (or generated SegmentProfiles).
2. The reference serializer emits TrainCharacteristicsRefs before every
   preserved child, including an imported SP_Zone and timing constraints.

Supply/preserve the correct zone and serialize all reference children in
schema order. Do not fix this by dropping TrainCharacteristicsRef or by
inventing an infrastructure-manager identity from the train's company ID.
Expose required zone configuration when authoring from scratch.

Export must also handle required TC identification children, the correct
OTN identification structure, and a real
`KilometreReferencePoint/KM_Reference` structure. The existing kilometre
projector writes a `value` attribute instead of that required child.

Validate complete generated JP, SP and TC documents, not just individual
objects or expected substrings. Fixing the first diagnostic is not evidence
that the resulting export is schema-valid.

## Acceptance examples and tests

- Import `1513_OL_ZUE/SFERA_SP_1513_12_Mellingen.xml` in its journey:
  the Mellingen service-point row displays railway km `22.8`, its inspector
  shows local position `0 m`, and no duplicate km-22.8 row appears.
- For `SFERA_SP_1513_13_Mellingen_Heitersberg.xml`, the reference at local
  position `0 m` can enrich the matching service point with `22.2`; the
  reference at `200 m` remains a marker at railway km `22.0`. Never display
  `200` as railway kilometres.
- A signal between two kilometre markers is ordered by local position but
  has no invented railway kilometrage.
- Two kilometre references at one position survive import, editing and export.
- Distinct operational objects at one position do not collapse into one row.
- Ambiguous location identities do not get silently associated.
- Decreasing kilometrage does not reverse journey order or alter SP_Length.
- No visible `#n` column remains; keyboard selection, editing, reorder and
  deletion still work, including announcements and referenced-point guards.
- Import → no-op export retains source identities, coordinate values,
  segment lengths, zone data and unsupported content. If fixture mode cannot
  preserve these, retain the original in Advanced mode rather than silently
  perform a lossy conversion.
- Integration tests run actual projection → serialization → XSD validation
  for JP, SP and TC, including missing-zone and wrong-child-order regressions.

## Additional confirmed defects and required safeguards

### P0 — Mode switching can discard journey data

Fixture → Advanced → Fixture is not a no-op, even for an authored fixture:

- Service-point positions disappear: projection emits no TimingPoint, while
  reverse projection reads service-point position only from TimingPoint.
- Curve-point positions disappear: the curve NSP encoder omits position.
- Range segments disappear: reverse projection always returns `segments: []`.
- Unsupported SP children have no preservation slot in the fixture model;
  re-projection drops them. Some warnings describe NSPs as “preserved”, but
  their payloads are not retained in the fixture used to export.
- The shell ignores reverse-projection warnings when switching modes.

These are data-safety defects, not merely incomplete display support. Keep
original payloads attached to editable entities, reconstruct supported
segments, and refuse a conversion that cannot retain required information.
Warnings alone are not a substitute for preservation, and mode switching
must not overwrite the original with a lossy reconstruction.

Regression: author two service points, a positioned curve and a bracket
station; switch modes twice without editing. All positions, range endpoints,
identities and unsupported payloads must be semantically unchanged. The
current pure projection/reverse-projection probe loses both service-point
positions, the curve position and the bracket segment.

### P1 — Position and kilometre-marker editing are missing

No per-kind editor currently exposes local position or kilometrage. The
kilometre-reference inspector says there are no additional fields, although
its model contains a reference value. Authors cannot fix imported coordinates
or position a newly added point through this interface.

Provide common position editing with explicit units and owning occurrence,
plus kilometre-reference value/metadata editing. Remove the `#n` decoration
from the inspector header as well as the list. Validate finite numeric input
and schema-compatible positions without replacing missing values with zero.

### P1 — Export bypasses validation in fixture mode

The export enablement check in fixture mode only requires a nonempty timeline.
It does not consult schema errors or fixture diagnostics, and export builds
the ZIP without validating the generated snapshot.

Validate the exact snapshot being downloaded. Block export on errors and
surface actionable diagnostics; do not rely on stale debounced lint results
or a successful projection call. Cover missing required fields, malformed
point structures and out-of-segment positions.

### P1 — Several point mappings are not SFERA-shaped

The point projector uses simplified structures that are not generally valid
under the bundled schema: Signal fields are written as flat attributes,
Balise is emitted directly rather than handled through BaliseGroup, and
SpeedChange/ProtectionSection are emitted as direct SP_Points children even
though that sequence does not permit them. The reverse projector also has no
BaliseGroup case, so standard balise groups are treated as unmodelled points.

Define and test the actual SFERA or supported NSP mapping for each editable
kind, including service-point TimingPoint creation. Unsupported kinds must
not appear to export successfully. Use real reference-fixture structures in
tests as well as synthetic editor-shaped objects.

### P1 — SegmentProfile versions are read from TrainCharacteristics

`buildTrainConfig` copies TC major/minor versions into both TC and SP version
settings. A no-edit round-trip probe with SP `3.7` and TC `1.2` changes the
SP setting to `1.2`.

Read SP versions from SP definitions. Preserve per-profile versions on import,
or keep the journey in Advanced mode if the authoring model only supports a
single common version. Never replace them with TC versions.

### P1 — Reorder/delete changes ownership implicitly

Projection assigns every intermediate point to the preceding service point
in the flat array. Moving a row across a service point changes its SP;
deleting an unreferenced service point also reassigns its following points,
or leaves them invalid at the start of the list. Stable endpoint IDs do not
protect against these semantic changes.

Require explicit ownership-changing actions and protect service points with
dependent content. Define whether a service-point move carries its owned
points, rather than silently treating it as an ordinary row move. Test move,
delete and cancel paths with positioned children and range endpoints.

## Scope boundaries

One SegmentProfile per service point is an existing fixture-authoring
restriction, not a general SFERA rule. This change must not silently collapse
multiple timing points or repeated segment occurrences into that restriction.

Automatic kilometrage interpolation, arbitrary XML editing and new point
kinds are outside this spec. Unsupported imported data must nevertheless be
preserved or explicitly kept in Advanced mode.

## Sources

Schema references are to the unmodified `SFERA_v3.00.xsd` declarations:
`location`, `KilometreReferencePoint`, `KM_Reference`,
`SegmentProfileIdentification_ComplexType`, `SegmentProfileReference`,
`SP_Points`, and `SP_ContextInformation`.

Examples above use the local `1513_OL_ZUE` reference files. The composition
and display rules are SFEX product decisions, not requirements imposed by
the schema.
