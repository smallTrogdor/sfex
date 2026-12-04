# 080 — `workspace/shell/fixture-page` with Advanced-view toggle

Part of `README.md`. Blocked by 020, 050, 060, 070. Blocks 090.

## Context

The shell now composes the fixture editor as the default and exposes the
existing SFERA-shaped editor (Route / SP / TC tabs) as an Advanced view.
The status bar and lint runner stay shell-provided and shared.

## Scope

- Promote `workspace-page` to a two-mode shell: Fixture (default) or
  Advanced. A single segmented control in the top bar switches between
  them. The URL reflects the mode so deep links work:
  `/` for Fixture, `/advanced` for the SFERA-shaped editor.
- Fixture mode composes:
  - `feat/train-config` (left pane or drawer)
  - `feat/timeline-editor` (main pane)
  - `feat/segments-editor` (right pane or drawer)
  - the existing status bar at the bottom
- Advanced mode composes exactly what today's `workspace-page` composes:
  the three tabs from tickets 020/040/050/060 of the first umbrella.
- Providers:
  - `WorkspaceStore` (existing), `LintRunner`, and the new `FixtureStore`
    are all provided at the shell boundary.
  - Mode switching does not re-provide any of them; both modes see the
    same stores.
- Mode-sync policy: the `FixtureStore` is the authoring source of truth.
  Switching to Advanced runs `projectFixtureToSfera` and replaces
  `WorkspaceStore` state with the result. Switching back runs
  `reverseProjectSferaToFixture`:
  - on `outcome: 'fixture'` with no warnings, the fixture is replaced
    with the reverse projection,
  - on `outcome: 'fixture'` with warnings, the fixture is replaced and
    the status bar surfaces a shell-level notification linking to the
    warning list,
  - on `outcome: 'advanced-only'`, the shell refuses the switch and
    shows a blocking notification with the specific reason.
- Fixture-level validator: new `FixtureValidator` service runs on each
  `FixtureStore` change, debounced the same way `LintRunner` is, and
  surfaces diagnostics into the same status bar through a small
  `DiagnosticFeed` facade. `sfex-lint` continues to run on the
  projected SFERA whenever Advanced is active.

## Out of scope

- Multi-workspace isolation. Still one workspace in memory.
- Keyboard shortcut for mode switching beyond `Tab` reachability.

## Acceptance criteria

- Shell imports feature public entry points only; no deep imports.
- Switching modes preserves data on the round-trippable path and refuses
  with a reason on the non-round-trippable path.
- Status bar remains the single source of truth for document health,
  fed by the fixture validator in Fixture mode and by the SFERA linter
  in Advanced mode (both feeds visible when both apply).
- `.spec.ts` covers:
  - mode switch preserves a simple fixture
  - mode switch preserves an advanced-only SFERA with a reason
  - fixture-validator diagnostics reach the status bar
- `ng lint`, `test:architecture`, and `ng build` pass.
