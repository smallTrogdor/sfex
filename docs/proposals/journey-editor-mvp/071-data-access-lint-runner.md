# 071 — `workspace/data-access/lint-runner`

Part of `README.md`. Blocks 030.

## Context

The status bar needs a stream of diagnostics. The `lint/` component
already validates SFERA XML and reports diagnostics; this ticket wires
it into the client as a data-access service with a reactive surface.

## Scope

- New `LintRunner` service in `workspace/data-access`:
  - exposes `diagnostics` (readonly signal), `isRunning` (readonly
    signal), and `lastRunAt` (readonly signal).
  - re-lints whenever the `Journey` snapshot changes, serializing it
    through the adapter from 070 before handing off to `lint/`.
  - debounces: at most one run in flight, coalesce rapid changes.
- Diagnostics shape includes severity, message, source
  (`SP` / `TC` / `JP` + identifier), and an optional
  element locator used by the status bar's "jump to" action.
- The runner is provided at the workspace shell boundary.

## Out of scope

- A worker thread. The MVP runs lint on the main thread; wrapping it in
  a worker is a later optimisation.
- Suppression rules. Severity overrides. Caching across sessions.

## Acceptance criteria

- `LintRunner` imports only from `lint/`'s public entry point and the
  adapter's public entry point. No deep imports.
- Debounce and "in flight" state covered by `.spec.ts`, using fake
  timers and a stub lint engine.
- Readonly signals; no public setter.
