# 090 — `workspace/feat/export`

Part of `README.md`. Blocked by 070.

## Context

The output is one `.zip` containing one XML file per SFERA message. File
names use the SFERA identifier so round-tripping another tool is
predictable.

## Scope

- Primary trigger in the shell top bar ("Export"). Disabled when no JP
  is loaded.
- The feature serializes:
  - one `JourneyProfile_<TrainIdentification>_<JP_Version>.xml`,
  - one `SegmentProfile_<SP_ID>_<SP_VersionMajor>.<SP_VersionMinor>.xml`
    per SP in the journey's library,
  - one
    `TrainCharacteristics_<TC_ID>_<TC_VersionMajor>.<TC_VersionMinor>.xml`
    per TC.
- Bundled with `fflate` (pinned, shared with 080). Download file name:
  `<TrainIdentification>-<JP_Version>.zip`.
- A "copy to clipboard (JP only)" quick action for debugging; no UI
  prose explaining it, just a secondary button.

## Out of scope

- Export of a subset. The MVP exports the whole journey.
- Export settings (indentation, encoding). UTF-8, two-space indent.

## Acceptance criteria

- Round-trip: a journey imported from 080 and exported again produces a
  zip whose contents match the original on the fields the editor
  touches, and byte-equivalently on the opaque payload fields.
- Export is disabled with a clear reason when the JP has blocking lint
  errors (configurable; for the MVP, block on errors, allow on warnings).
- `.spec.ts` covers: file naming, disabled state, opaque-field preservation.
