# Review step: refactoring to Lyne components

Implementation guide. No code has been changed yet.

## How this was investigated

- Read the Review feature (`src/app/workspace/feat/journey-review`), the Journey view and workspace page for conventions, and the installed Lyne typings (`@sbb-esta/lyne-elements` 5.15.0, `@sbb-esta/lyne-angular` 22.12.1, theme `lean-off-brand-theme.css`).
- Ran the app in headless Chromium, uploaded the `data-access/fixtures` files, edited a Service Point name, and opened the Review step in three states: no changes, one changed file, one file with a lint error (a fixture with an unexpected `<SP_Bogus/>` element). Screenshots read, console clean, DOM dumped.

Limits you should know about:

- `ng serve` does not start in the sandbox. `node_modules` was installed on macOS and only has `darwin-arm64` native bindings (rolldown, esbuild). I served the prebuilt `dist/sfex-client/browser` instead.
- That `dist` is older than the source. It still renders the file filter as `sbb-toggle`, while the current `journey-review.html` uses `sbb-radio-button-group`. Everything else I compared matched the source, but treat the screenshots as "seen, possibly slightly stale". Re-check against a fresh build before starting.
- Not checked: keyboard behavior, screen reader output, zoom, dark mode, lists with many files. ADR 0002 makes this desktop-only, so mobile was not checked on purpose.
- The `docs/agents/frontend-architecture*.md` files that the README points to are not in the sandbox. Module rules below come from `sheriff.config.ts` only.

## What the Review step is made of today

| Part                                                      | Today                                                                                          | Lyne already?      |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------ |
| Export button, "Back to review", "Export anyway"          | `sbb-button`, `sbb-secondary-button`                                                           | yes                |
| Confirm dialog                                            | `sbb-dialog`                                                                                   | yes                |
| "Lint failed" message                                     | `sbb-notification`                                                                             | yes                |
| File search                                               | `sbb-form-field` + input                                                                       | yes                |
| All / Changed / Errors filter                             | `sbb-radio-button-group`                                                                       | yes, but see below |
| Summary line ("1 of 4 files changed. 1 error in 1 file.") | `<p>` with `<strong>`                                                                          | no                 |
| File list with sections, selection, counts                | `ReviewFileList`: hand-built `ul` of `button`s, own header rows, own selected and hover styles | no                 |
| Lint problems                                             | `ReviewProblems`: hand-built buttons with a red left border                                    | no                 |
| File heading                                              | `<h2>` with custom size                                                                        | no                 |
| Diff                                                      | `ReviewDiff`: CSS grid, own colors, own "Show N unchanged lines" button                        | no                 |
| Master/detail frame                                       | CSS grid with 1px borders, `calc(100vh - 22rem)`                                               | no                 |

About 430 lines of the feature (`review-file-list.ts`, `review-problems.ts`, `review-diff.ts`, `journey-review.scss`) are custom UI. Most of that has a Lyne equivalent.

## Findings from the running app

1. Problems are marked by color only. A problem line in the diff gets a red `box-shadow` bar and nothing else. The problem list uses a red border. Nothing says "error" in text or shape (WCAG 1.4.1).
2. `ReviewProblem.severity` is `'error' | 'warning'`, but `ReviewProblems` styles every problem as an error, and the counts only include errors. A warning looks like an error in the list.
3. Focus styling uses `--sbb-color-charcoal` (raw palette) in three components. Lyne has `--sbb-focus-outline-*` tokens.
4. Spacing, font sizes and radii are hard-coded rems. Lyne has `--sbb-spacing-fixed-*` tokens.
5. Language mix. The stepper labels and Weiter/Zurück are German. All Review content is English. The Lyne UX writing rule is one interface language. This is not part of the refactor, but decide it before touching strings so the new labels do not add to the mix.
6. The summary is one sentence that merges two facts (changes, lint result) and changes meaning while lint runs. The lint state has no visual status.

## Decisions

### D1. Keep the master/detail grid, do not use `sbb-sidebar`

`sbb-sidebar-container` is what the Journey view uses, so it is tempting. A sidebar is closable (close button, Escape calls `close()`) and meant for secondary content. The file list here is permanent primary navigation. Fighting the closing behavior costs more than it saves, and layout CSS is a legitimate custom part. Keep the grid, and switch its borders, background and spacing to tokens.

### D2. Keep the diff as a custom component

Lyne has no diff or code view. `sbb-table` would give row hover and borders that are noise in a diff, and the folded "gap" rows do not fit a table. Keep `ReviewDiff`. Change only:

- the "Show N unchanged lines" `<button class="gap">` to `sbb-block-link-button` (verified: default slot, `icon-name`). Check the icon name against the installed icons before using one.
- focus outline to `--sbb-focus-outline-*` tokens
- add a non-color marker for problem lines (finding 1)

### D3. File list and filter: tags plus radio panels (recommended), or accordion (fallback)

Recommended:

- Filter: replace the radio group with `sbb-tag-group` and three `sbb-tag`s. Tags are Lyne's filter control. The `amount` slot shows the counts that are currently only in the summary and section headers: `All 4`, `Changed 1`, `Errors 1`.
- List: one `sbb-radio-button-group` (vertical, `size="s"`) with an `sbb-radio-button-panel` per file. This is a "pick one of N" control, so selection, arrow-key navigation and the selected style come from Lyne and `[attr.aria-current]` plus custom CSS go away. Use `subtext` for the root name (SegmentProfile), `suffix` for "1 error", and `badge` with `sbb-card-badge` for "Changed" if it fits.
- Order: errors first, then changed, then unchanged, in one list.

This removes the three section headers and the `unchangedCollapsed` state. That is a behavior change: today unchanged files are hidden by default. Options if that matters: default the filter to "Changed" when anything changed (needs your call), or use the fallback.

Fallback (keeps behavior): `sbb-accordion` with `multi` and one `sbb-expansion-panel` per section ("With errors", "Changed", "Unchanged"). Unchanged starts collapsed. `[expanded]` is forced open while a search or filter is active, which replaces `toggleUnchanged`. Inside each panel use the file buttons. A radio group cannot span panels (it only takes panels as direct children), so selection and arrow keys would not be shared. That is why this is the fallback.

Open risk for the recommended option: `content-visibility: auto` in the current list suggests long lists were expected. Radio panels are heavier than plain buttons. Spike with about 500 files before committing (see Phase 0).

### D4. Problems: `sbb-notification`, one per problem

- `type="error"` for errors, `type="warn"` for warnings (fixes finding 2). The notification has `type` values `info | note | success | warn | error`. Use `readOnly`, as the upload step already does.
- Content: message as the text, `path` and `hint` as secondary lines, and a `sbb-block-link-button` "Go to line 3" that emits `jump`. The whole-row button becomes an explicit link, which is clearer for keyboard and screen reader users.
- Keep the scroll cap (`max-height` on the host).

### D5. Summary: `sbb-status`

- Changes fact: plain text ("1 of 4 files changed.").
- Lint fact: `sbb-status` with `type="pending"` while running, `error` when errors, `success` when none. The existing "Lint failed" `sbb-notification` stays, and the status can be `warning` in that case.
- Keep an `aria-live="polite"` wrapper around both.

### D6. Small swaps

- `<h2>` to `sbb-title level="2" visualLevel="4"` (the Journey view already uses `sbb-title`).
- Search stays. Optionally add `sbb-form-field-clear`.
- Prev/next change buttons stay. Add `icon-name="arrow-up-small"` / `"arrow-down-small"` as the Journey view does.
- Leave the "No Journey is loaded" and "No changes." paragraphs as they are. They are small inline empties, and the Journey view does the same. Changing one screen but not the other would break consistency.

## Phases

Each phase should end with the verification loop below.

### Phase 0: spike (about 1 hour)

Throwaway page or branch, not committed.

1. Render 500 `sbb-radio-button-panel`s in a group. Check scroll smoothness, arrow keys, and that setting `value` from a signal selects the panel.
2. Check that `sbb-tag-group` works with `[value]` and which output the Angular wrapper exposes. I found `didChange` on the element; the wrapper output name is not verified.
3. Check `amount` slot rendering in the lean theme.
4. Decide D3 (recommended or fallback) from the result.

### Phase 1: no behavior change

1. Tokens: replace hard-coded colors, spacing, focus outlines in `journey-review.scss` and the three `ui/*` components.
2. `ReviewDiff`: gap button to `sbb-block-link-button`, add the non-color problem marker.
3. Heading to `sbb-title`.

### Phase 2: problems and summary

1. `ReviewProblems`: switch to `sbb-notification` per problem, map severity, add `sbb-block-link-button`. Keep the `problems` input and `jump` output, so `JourneyReview` does not change.
2. Summary: add `sbb-status`. Add a `warningCount` computed if warnings should be counted; today only errors are.

### Phase 3: file list and filter

Per D3. `ReviewFileList` keeps its role as the presentational `ui` component. Its input changes from `rows` (headers and files) to a flat `files` list if the recommended option wins, and `ReviewListRow` and the section logic in `journey-review.ts` shrink accordingly.

## Files touched

| File                                      | Change                                                         |
| ----------------------------------------- | -------------------------------------------------------------- |
| `journey-review.html`, `.ts`, `.scss`     | summary, filter, tokens, remove section state (D3 recommended) |
| `ui/review-file-list/review-file-list.ts` | rebuild on radio panels (or accordion)                         |
| `ui/review-problems/review-problems.ts`   | rebuild on `sbb-notification`                                  |
| `ui/review-diff/review-diff.ts`           | link button, tokens, problem marker                            |
| `ui/*/index.ts`                           | export types that moved (`ReviewListRow` may disappear)        |

Imports are all from `@sbb-esta/lyne-angular/...`, as in the rest of the repo: `tag` (`SbbTag`, `SbbTagGroup`), `radio-button-panel`, `card` (`SbbCardBadge`), `status`, `notification`, `link` (`SbbBlockLinkButton`), `title`. Verified to exist in 22.12.1. No new dependencies.

Sheriff: `feat/journey-review/ui/<component>` is `type:ui`, which may import only `ui`, `domain` and `util`. Keep state in `JourneyReview` and keep the `ui` components to inputs and outputs. Do not import `data-access` from them.

## Verification

Run locally (not possible in the sandbox, see above):

- `npm run typecheck`, `npm run lint`, `npm run test:architecture`, `npm run format:check`
- `ng test` (Vitest in Chromium). There is no Review spec today. Add one for `JourneyReview`: filter narrows the list, picking a file shows its diff, a lint error opens the confirm dialog on export.
- `ng build`

Then in a browser (or with the frontend-verification loop), for each of the three states above:

- screenshot, console clean
- keyboard only: reach search, filter, file list, a problem link, diff gap links, export, and the dialog; focus is visible and returns after the dialog closes
- 200% zoom, light and dark mode
- a warning-severity problem renders as a warning, not an error (needs a fixture; I did not find one)
- the error state is recognizable without color

## Not covered

- Workspace shell (masthead with a text "SFEX" brand and `h1`, instead of a Lyne header and logo). Same kind of gap, different scope.
- The duplicated frame hack (`calc(100vh - Nrem)` and `--page-gutter` bleed) in Review and Journey view.
- German/English strings (finding 5).
