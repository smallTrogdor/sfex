# 050 — `workspace/feat/train-config`

Part of `README.md`. Blocked by 020. Blocks 080.

## Context

One screen for the whole train configuration. Short form; everything
here affects deterministic id generation and projected SFERA.

## Scope

- Feature component renders a single form, no tabs, no cards:
  - TrainIdentification: OTN (operational train number) and TAF/TAP
    identifiers (two inputs, at least one required; matches the Dart
    `TrainIdentification` class choice).
  - BrakeSeries: `trainSeries` select (A/R/N/D/O/W/S from the Dart
    enum) + `brakedWeightPercentage` number input.
  - Available brake series: compact list editor (one row per entry,
    inline add/remove), used by the DAS-Client's driver-choice UI.
  - Journey-wide overrides: `trainLength`, `trainWeight`,
    `trainMaxSpeed` (all optional).
  - Version controls: default `01` / `000` for SP and TC; collapsed
    behind an "Advanced identifiers" disclosure.
- All edits flow through `FixtureStore` commands; the feature holds no
  mirrored copy of the state.

## Out of scope

- TC_Features (traction force, braking force, axle-load speed profile).
  Future ticket when a DAS-Client test actually needs them.
- The fixture-level validator running on these fields; 080 owns status
  bar wiring.

## Acceptance criteria

- No imports of sibling features; no deep imports.
- Keyboard-reachable; focus returns to the just-edited field after a
  commit.
- `.spec.ts` covers the three required-pairs on TrainIdentification,
  brake-series edit, and overrides round-trip through the store.
- Lean: no instructional prose inside the form.
