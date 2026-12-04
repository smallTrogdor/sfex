# 030 — Linter status bar

Part of `README.md`. Pulls data from 071.

## Context

The POC had no sense of document health. A product-grade editor shows lint
state continuously, like a compiler status bar in an IDE. The status bar
belongs in `workspace/shell` because it's a shell-level composition
concern, not a feature.

## Scope

- New shell-private status bar component rendered by `workspace-page`.
- Reads an injected `LintRunner` signal (ticket 071) and reflects:
  - aggregate counts: errors, warnings, infos
  - the newest diagnostic's message, truncated
  - running state when a lint pass is in flight (`sbb-loading-indicator`)
  - "Unlinted" when no JP is loaded
- Clicking a count opens a popover (`sbb-popover`) with the grouped
  diagnostics; each row shows severity, message, source file
  (SP / TC / JP), and a short location. Selecting a row dispatches a
  store command to jump to that element — scope the jump to simple cases
  for the MVP (select an SP in the library, scroll a SPR into view).
- Keyboard: `F8` / `Shift+F8` cycle through diagnostics.

## Out of scope

- Editing diagnostics. Suppression rules. Severity overrides.
- A full problems panel. Popover is enough for MVP.

## Acceptance criteria

- Status bar is always visible at the viewport bottom and does not shift
  tab content when its message changes.
- Zero-diagnostic state is a calm green status, not a toast.
- Status bar has no direct dependency on the `lint/` component — it only
  consumes `LintRunner`'s readonly signals.
- Colocated `.spec.ts` covers counts rendering, running state, and the
  "no JP loaded" state.
- Sheriff accepts the module placement.
