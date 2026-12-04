# SFERA journey editor MVP

Umbrella for the first vertical slice of the journey editor in `client/`.
Children are the tickets in this directory, numbered in dependency order.
Blocking relationships live in each child.

## Goal

Load, edit, lint, and export a single SFERA journey — one `JourneyProfile`,
its `SegmentProfile` definitions, and its `TrainCharacteristics` definitions —
with SFERA-conformant XML on both ends. Multi-journey, persistence, and
collaboration are out of scope for the MVP.

## Scope decisions (settled)

- **One journey in memory.** No workspace list, no persistence across reloads,
  no multi-journey comparison.
- **Zip export.** SFERA ships `SP`, `TC`, and `JP` as separate messages. Export
  bundles them in one `.zip` so the user gets one artefact to share. Add
  `fflate` (small, well-maintained) as the only new runtime dependency and
  pin an exact version. Decompression for import can use the same library.
- **No invented JP name.** A `JourneyProfile` is identified by its
  `TrainIdentification` + `JP_Status` + `JP_Version` per the XSD, not by a
  free-text name. The POC's "journey name" field is dropped. Empty state is
  "No Journey Profile loaded"; the editor unlocks after import or after the
  user explicitly creates a new JP.

## Definition of done applied to every feature ticket

The POC was a sketch. The real editor must feel like a tool, not a demo.
Each feature ticket must satisfy the following before closing:

- **Lean layout.** No helper paragraphs explaining the domain inside the UI.
  Reach for density: compact lists, inline controls, no decorative cards.
  One-line empty states.
- **Keyboard first.** Every destructive action is reachable with Tab; focus
  stays put after a command; reorder works with `Alt+ArrowUp/Down` in
  addition to the mini-buttons.
- **Status reflected, not narrated.** Errors surface in `sbb-notification`
  (toast) for actions and in the status bar (see `030-linter-status-bar.md`)
  for document state. No inline "this is a POC" prose.
- **Architecture clean.** Placement, imports, and providers follow
  `docs/agents/frontend-architecture.md`. No module exceptions, no
  cross-feature imports, no `providedIn: 'root'` on workspace stores.
- **Verified.** `ng lint`, `ng test`, `test:architecture`, and `ng build`
  pass. Feature's own `.spec.ts` covers the commands it introduces.

## Child tickets

| # | Ticket | Blocks |
|---|--------|--------|
| 010 | `data-access/workspace-store` | 020, 040, 050, 060 |
| 020 | `shell/workspace-page` composition | 040, 050, 060 |
| 030 | `shell` linter status bar | — (pulls from 070) |
| 040 | `feat/segment-profile-library` | 060 |
| 050 | `feat/train-characteristics-library` | 060 |
| 060 | `feat/route-editor` | — |
| 070 | `data-access/sfera-xml` adapter | 080, 090 |
| 071 | `data-access/lint-runner` | 030 |
| 080 | `feat/import` | — |
| 090 | `feat/export` | — |
