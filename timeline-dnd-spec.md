# Drag-and-drop reordering in the timeline editor list

## Context

The timeline list in `client/src/app/workspace/feat/timeline-editor` already supports reordering via up/down buttons and an `Alt+ArrowUp`/`Alt+ArrowDown` shortcut on the focused row. The store already exposes `FixtureStore.reorderTimelinePoint(id, newIndex)` and `moveTimelinePoint(id, delta)`, so no data-access change is needed. The linter enforces segment-reference validity; the editor surfaces thrown errors through its existing `error` signal.

## Goal

Let the user reorder timeline points by dragging rows, with full keyboard parity.

## In scope

- Drag-and-drop reordering of rows in `timeline-editor`.
- Keyboard reorder via the CDK a11y pattern (see below).
- Commit through `FixtureStore.reorderTimelinePoint` on drop. Change applies immediately, same as other edits.
- Replace the current `Alt+ArrowUp`/`Alt+ArrowDown` shortcut on the row-select button; keyboard reorder now goes through the handle.

## Out of scope

- Other lists (segments, libraries, routes). File separate tickets if wanted.
- Multi-select drag.
- Cross-list drag.
- UI-side validity enforcement; the linter remains source of truth.

## UX

- Drag handle at the start of each row's actions column, using the `dragbar-small` Lyne icon (fall back to a comparable grip glyph if not present in the icon set).
- Pointer drag starts from the handle only. Clicking a row still selects it. Existing up/down nudge buttons and delete button stay.
- While dragging: source row rendered as a ghost, a drop indicator shows the insertion point, auto-scroll near the top and bottom of the list.
- Drop on original position: no-op.
- Drop elsewhere: call `reorderTimelinePoint(id, newIndex)`. On thrown error, set the `error` signal with the error message.

## Keyboard

- Focus on the handle, then:
  - `Space`/`Enter`: pick up the row. Announce "Point #N grabbed." via `aria-live`.
  - `ArrowUp`/`ArrowDown` while grabbed: move insertion point; announce the new target index.
  - `Space`/`Enter`: drop and commit.
  - `Escape` or blur: cancel, return to original index.
- Remove the `Alt+ArrowUp`/`Alt+ArrowDown` handler from `handleRowKeydown` on the row-select button.

## Accessibility

- Handle is a `<button>` with `aria-label="Reorder point #N"` and `aria-describedby` pointing to a short usage hint (e.g. "Press Space to pick up, arrow keys to move, Space to drop, Escape to cancel.").
- Single `aria-live="polite"` region announces grab, each move, drop, and cancel.
- Focus returns to the handle of the moved row after drop or cancel.
- Respect `prefers-reduced-motion` for drop animation.

## Technical approach

- Use `@angular/cdk/drag-drop` (`CdkDropList`, `CdkDrag`, `CdkDragHandle`). Already a dependency (`@angular/cdk ^22.0.0`).
- Handle `cdkDropListDropped` and translate `previousIndex`/`currentIndex` into a single `reorderTimelinePoint` call. Do not locally mutate the rows signal; let the store drive the re-render. This keeps a single source of truth and avoids a flicker between optimistic DOM state and store state.
- Keep `trackById` unchanged.
- No changes to `FixtureStore` or any domain code.

## Tests

- `TimelineEditor` unit specs:
  - Drop at a different index calls `reorderTimelinePoint(id, newIndex)` once.
  - Drop at the same index does not call the store.
  - Thrown errors from the store surface in the `error` signal.
  - Row-select button no longer reacts to `Alt+ArrowUp`/`Alt+ArrowDown`.
- Keyboard spec: grab-move-move-drop sequence on the handle produces one `reorderTimelinePoint` call with the final index.
- All existing `timeline-editor.spec.ts` cases stay green.

## Verification

Per `docs/agents/frontend-architecture.md`: frontend lint, application tests, and build. The architecture-verification tests only need to run if dependencies or module boundaries change; they shouldn't here.
