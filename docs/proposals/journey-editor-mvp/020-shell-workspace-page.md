# 020 — `workspace/shell/workspace-page` composition

Part of `README.md`. Blocked by 010. Blocks 040, 050, 060.

## Context

`workspace-page` currently renders the Lyne demo (name, enthusiastic,
counter). Replace it with the real shell: a lean three-area layout that
composes the sibling features and hosts the linter status bar.

## Scope

- Provide `WorkspaceStore` at this component's level.
- Layout, top to bottom:
  1. **Top bar** — `sbb-header` with project signet, journey identity
     (TrainIdentification + JP version when loaded, else "No Journey
     Profile loaded"), and primary actions (Import, Export, New JP).
  2. **Main pane** — `sbb-tab-group` with three tabs: Route, Segment
     Profiles, Train Characteristics. Each tab's content is the feature
     component from 040 / 050 / 060, wired through the store.
  3. **Status bar** — persistent, fixed to the viewport bottom, rendered by
     the component from 030.
- Features communicate through store commands only. No sibling imports.

## Out of scope

- No in-tab prose explaining what an SP or TC is. Empty states are one
  line.
- No business logic in the shell beyond wiring commands to feature events.

## Acceptance criteria

- Shell imports feature public entry points only; no deep imports.
- The status bar sits outside the tab group and is visible on every tab.
- Tab switching does not reset feature-local transient state in a way that
  surprises the user (e.g. in-progress reorder stays put).
- Shell `.spec.ts` asserts the three features are rendered and the store
  is provided once.
- `ng lint`, `test:architecture`, and `ng build` pass.
