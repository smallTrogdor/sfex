# 090 — Wire import/export through the projector

Part of `README.md`. Blocked by 030, 040, 080.

## Context

The existing `feat/import` and `feat/export` features operate on
`WorkspaceStore` (the SFERA-shaped model). In the fixture world, import
has to reverse-project into `FixtureStore` and export has to project
`FixtureStore` into SFERA before serialising. The features keep their
public surface — one Import button, one Export button in the shell top
bar — and change only their internals.

Event payloads (`G2B_EventPayload`) are explicitly not journey data in
the DAS-Client mock. Import must skip them cleanly; export must never
produce them.

## Scope

- `feat/import`:
  - after unzipping / reading the file list (unchanged), partition the
    documents by root element:
    - JP + SP + TC go to the SFERA parsers,
    - `G2B_EventPayload` files are counted and dropped with a single
      "skipped N event payload(s)" notification (not an error),
    - unknown roots stay an error.
  - with the SFERA set in hand, call `reverseProjectSferaToFixture`:
    - on `outcome: 'fixture'` (with or without warnings), call
      `FixtureStore.replaceFixture(...)` and surface warnings as
      notifications, grouped by category.
    - on `outcome: 'advanced-only'`, call
      `WorkspaceStore.replaceJourney(...)` and auto-switch the shell
      to Advanced mode with the reason pre-shown.
  - duplicate-detection and "exactly one JP" checks stay in
    `feat/import`.
- `feat/export`:
  - if the shell is in Fixture mode, read `FixtureStore`, project with
    `projectFixtureToSfera`, then run the existing SFERA serialisers +
    `fflate` bundling (unchanged file naming).
  - if the shell is in Advanced mode, keep today's path: read
    `WorkspaceStore` and serialise directly.
  - "Copy JP" quick action behaves the same in both modes.
  - No event-payload files in the exported archive.
- No new runtime dependency.

## Out of scope

- Export of a subset. Still the whole fixture.
- Export of multiple fixtures at once.
- Generating event payloads. That stays the mock server's job.

## Acceptance criteria

- Round-trip: a fixture built in Fixture mode, exported, and re-imported
  lands back in Fixture mode with no warnings and byte-stable opaque
  payload.
- Round-trip against the reference fixture: importing the real
  `1513_OL_ZUE` bundle lands in Fixture mode; exporting it produces a
  zip whose JP / SP / TC content is byte-identical on the fields the
  projector owns and byte-identical through the opaque-NSP codec on
  everything else.
- Hostile SFERA (cross-interval TCRef, TCRef not at `location="0"`,
  multiple TCs) imports in Advanced mode with the reason pre-shown;
  exporting from Advanced behaves exactly like today.
- Event-payload handling: importing a bundle that contains event XML
  files alongside JP/SP/TC succeeds, surfaces a single notification
  about the skipped count, and leaves the store unaffected by those
  files.
- `.spec.ts` covers the four round-trip cases above, the Advanced-mode
  fallback path, and the event-skip notification.
- `ng lint`, `test:architecture`, and `ng build` pass.
