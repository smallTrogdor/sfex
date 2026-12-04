# Vertical pearl-chain in the timeline editor

Status: draft. Related: [`docs/specs/timeline-editor.md`](./docs/specs/timeline-editor.md).

## Goal

Show the fixture-mode journey as a vertical pearl-chain next to the row
list: one bead per service point, in order. Pure visual decoration; no
interaction.

## Scope

In:

- A vertical pearl-chain down the left edge of the row list in
  `timeline-editor`.
- One bead per `servicePoint` row, in the same order as the list.
- Each bead vertically aligned with its service-point row.

Out:

- Click, hover, selection, keyboard — anything interactive.
- Beads for non-service-point kinds.
- `FixtureStore` or domain changes.

## UX

- Uses `sbb-pearl-chain` and `sbb-pearl-chain-node` from
  `@sbb-esta/lyne-angular/pearl-chain`. Vertical orientation falls out
  of stacking the nodes vertically.
- Bead type: `stop` for every service point, or `start` / `end` for the
  first and last.
- Hide the chain when fewer than two service points exist.

## Technical approach

- New feature-private UI component
  `workspace/feat/timeline-editor/ui/timeline-pearl-chain/`, consumed
  only by `timeline-editor.ts`. Follows
  `docs/agents/frontend-architecture.md`: input-only, no store.
- Input: `rows` (the shape the feature already computes). No outputs.
- Alignment: bead column is a sibling of the row list; CSS keeps beads
  at the same vertical position as their service-point rows.

## Tests

- Renders one bead per service-point row, in order.
- Non-service-point rows produce no bead.
- Fewer than two service points: component renders nothing.

## Verification

Frontend lint, application tests, build.
