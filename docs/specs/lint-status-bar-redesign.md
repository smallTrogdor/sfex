# Lint status bar redesign

Status: implementation in progress; automated build/browser validation and manual accessibility checks remain outstanding. Local draft for a GitHub issue (publishing is currently blocked by missing `gh` authentication).

Product-owner decision: approved mode-specific scope (Fixture checks in Fixture mode; SFERA lint in Advanced mode), replacing merged totals.

## Goal

Help people answer three questions without interrupting editing:

1. Have the current changes been checked?
2. What needs attention first?
3. Where can I read the full diagnostic and act on it?

Keep the default view quiet. Reveal detail deliberately, without a modal interrupting the work.

### Assumptions

- People primarily use SFEX on a desktop while editing, but the flow must remain usable with touch, narrow viewports, keyboard-only input and 200% zoom.
- Interface language remains English. Use the domain term **diagnostic**, with severity labels **Error**, **Warning** and **Information**.
- These are design assumptions, not user-research findings. Validate the proposed flow with representative users before treating it as proven.

## Current problems

Based on `client/src/app/workspace/shell/status-bar/` and its data sources:

- A dark full-width surface and saturated pills give routine status excessive visual weight.
- Separate severity buttons all toggle the same unfiltered popover. The bar can show `0 error(s)` despite containing only warnings.
- `Unlinted`, `Clean`, `info(s)` and repeated `No diagnostics` are less clear than direct task-oriented feedback.
- The preview takes the last diagnostic, not the highest-priority one, and is truncated before both display and tooltip. The tooltip cannot recover the original message.
- The custom `role="dialog"` popover has no implemented dialog focus lifecycle or Escape handling. Its four-column rows do not adapt well to narrow widths.
- Clicking a row closes the popover but does not navigate to the affected content. The presentation promises more than the action delivers.
- F8 only works while focus is inside the bar, and the initial forward step skips the first diagnostic.
- The entire interactive bar is a live region. Ordinary updates can cause unnecessarily verbose announcements.
- An empty diagnostic array is not sufficient evidence that the current content passed lint. The current model lacks explicit pending, stale and failed states.
- Fixture diagnostics and SFERA lint diagnostics are merged without explaining their scope. The stores can represent different snapshots: switching from Fixture to Advanced projects content, rather than continuously keeping both stores equivalent.

## Proposed experience

### 1. Quiet summary bar

Use a neutral, separated surface at the bottom of the workspace. One status statement on the left; one explicit disclosure action on the right. Do not make the entire bar clickable or add it to the tab order.

Desktop example, collapsed:

```text
────────────────────────────────────────────────────────────────────────
Diagnostics   2 errors · 1 warning     [Show diagnostics]
────────────────────────────────────────────────────────────────────────
```

Clean example:

```text
Diagnostics   No diagnostics           [Show diagnostics]
```

- Counts are text, not separate clickable pills. Hide zero-count severities.
- Use correct singular/plural forms: `1 error`, `2 errors`, `1 warning`, `2 warnings`, `1 information item`.
- Error before warning before information. Information is neutral, not a success or warning state.
- Remove the rotating/last-message preview. The panel is the reliable home for full messages; the summary is stable and scan-friendly.
- The action toggles between **Show diagnostics** and **Hide diagnostics**, with an expanded state and a relationship to the panel.
- Keep disclosure available when there are no diagnostics so users can inspect scope and status. Before there is editable content, use the empty state below instead of inventing a passing result.
- No new primary filled button. This is a supporting workspace action.

### 2. Docked diagnostics panel

Open a non-modal panel immediately above the bar. It occupies layout space rather than floating over editable content. Keep the editor usable while it is open.

```text
Diagnostics                                      [Hide diagnostics]
Scope: Fixture checks                  Check: Complete

Severity [All severities ▾]

Error    Service point “…” needs an abbreviation.
         Fixture · SERVICE_POINT_MISSING_ABBREVIATION
         Target: …

Warning  Service point “…” has no kilometrage…
         Fixture · SERVICE_POINT_MISSING_KILOMETRAGE
         Target: …
────────────────────────────────────────────────────────────────────────
Diagnostics   1 error · 1 warning       [Hide diagnostics]
```

- Use a labelled region with a real heading, not dialog semantics. Opening the panel does not trap focus or prevent editor interaction.
- Default panel height: approximately one-third of available workspace height; cap it so the editor retains meaningful space. Header/filter controls remain visible while the list scrolls.
- Use a single severity filter: **All severities**, **Errors**, **Warnings**, **Information**. Do not add search, source filters or sorting controls in the first version.
- Filter selection changes only the list. The bar always reports totals for the current scope. Show `Showing 2 of 7 diagnostics` when filtered.
- For a filter with no matches, show `No warnings.` (or the matching severity) and **Show all**. Do not imply that there are no diagnostics overall.
- Stable ordering: errors, warnings, information; preserve producer order within each severity and source. Do not jump the list back to the top on every run.
- Each diagnostic is a semantic list item. Show the complete message first, then source, rule/code and available location. Wrap long messages, identifiers and paths. Never require a tooltip to read essential information.
- Keep absent locations absent; do not show empty columns or invented line numbers. Distinguish generated-document line numbers from editor field locations.
- Retain producer identity and rule/code rather than flattening every item into just a message. Do not merge distinct diagnostics merely because their wording matches.
- Do not invent hints. If a producer supplies a hint, show it separately as **Hint**; adding new hint generation is out of scope.

### 3. Honest actions

In the first version, diagnostic rows are readable content, **not buttons**. Clicking a row must not close the panel or imply navigation that is not implemented.

Editor navigation is a follow-up capability: add a labelled **Show in editor** action only when a diagnostic has a verified mapping to an existing editor target. Such an action must reveal the correct mode/tab, focus the affected control and preserve the diagnostics panel. Unmappable items remain readable without a dead or misleading action. Do not switch editor modes or mutate content merely to inspect a diagnostic.

## State and feedback model

Track state against the current content revision and check scope, not the number of diagnostic rows or the presence of Segment Profile references.

| State | Summary copy | Panel behavior |
| --- | --- | --- |
| No editable content | `No journey loaded` | Explain `Create or import a journey to start checking.` Reuse existing workspace entry actions rather than duplicating them in the bar. |
| Content exists, no completed run | `Not checked yet` | Explain that checks start automatically. Never show a success state. |
| Change queued / running, no prior result | `Checking…` | Loading feedback; no passing claim. |
| Change queued / running, prior result exists | `Checking… Previous results shown` | Preserve prior diagnostics, clearly marked as previous results. |
| Completed, no diagnostics | `No diagnostics` | `No diagnostics from the latest check.` Include scope. Do not claim that export or every possible check succeeded. |
| Completed, diagnostics exist | Nonzero severity totals | Full current list and scope. |
| Check failed | `Check failed` | `The check could not finish. Try again.` Show **Retry check**; keep any prior results explicitly marked as previous. |

Additional rules:

- Enter pending/stale state as soon as relevant content changes, including the debounce interval. A previous zero-result run must not appear current while edits await checking.
- Preserve the last completed result during a new run; do not clear counts/list first and flash a false clean state.
- Only the latest content revision may commit results. A superseded or failed run must not replace newer results or clear their status.
- Show checking text immediately. Delay an animated loading indicator for short checks (about 300 ms) to avoid flicker; respect reduced motion.
- Do not automatically open the panel when diagnostics arrive. If it is already open and all diagnostics resolve, leave it open with the empty success message.
- Preserve focus, severity filter and scroll position across updates where possible. Use stable diagnostic identity rather than row index. If a focused item disappears, move focus to a nearby remaining control or the panel heading without returning it to the editor unexpectedly.
- Closing and reopening within the same journey preserves the filter. Loading a different journey resets it to All severities and clears old results immediately.

### Scope is part of correctness

Both `LintRunner` and `FixtureValidator` currently run independently. A polished combined total must not imply that both checked the same current content.

First-version rule:

- In **Fixture** mode, show current Fixture diagnostics and label scope **Fixture checks**.
- In **Advanced** mode, show current SFERA lint diagnostics and label scope **SFERA lint**.
- Do not include diagnostics from the inactive store in the summary, list or keyboard navigation. On a mode change, transition to the new scope's honest current/pending state without briefly displaying the old scope's totals.
- In Fixture mode, include the short explanation `Fixture checks only. SFERA lint results are shown in Advanced mode.` This explicitly avoids presenting a zero Fixture count as a successful SFERA lint run.
- Before implementation, confirm this scope decision with the product owner: it intentionally changes today's unconditional merged total. If combined checks are required in Fixture mode, they must first run against a matching projected revision and expose partial/pending/failure states per producer. Do not quietly implement combined totals over unrelated snapshots.

## Keyboard and accessibility

Target WCAG 2.2 AA and follow Lyne's interaction conventions.

- Disclosure is a real Lyne button, operable with Enter/Space. It exposes expanded state and the controlled panel identifier.
- Opening with the disclosure keeps focus on that button. Tab reaches the panel controls in a meaningful order. Closing from inside the panel returns focus to the disclosure.
- Escape closes the panel only when focus is inside it and no nested control needs Escape first. Do not intercept unrelated editor keyboard interactions.
- Retain F8 / Shift+F8 as workspace-scoped next/previous diagnostic shortcuts, excluding modal/nested interactions that own the key. Advertise the shortcuts in panel help; do not rely on them as the only way to read diagnostics.
- The first F8 selects/focuses the first visible diagnostic; the first Shift+F8 selects/focuses the last. Subsequent steps follow the filtered list and wrap. Open the panel if necessary; scroll and focus the selected diagnostic with a visible indicator. These shortcuts inspect diagnostics, not navigate to an editor field.
- Use programmatic focus for the current diagnostic rather than putting every list item in the Tab sequence. With no visible diagnostics, shortcuts do nothing and never suppress a useful browser action unnecessarily.
- Use a small, separate polite live region for concise settled summaries, e.g. `Check complete. 2 errors and 1 warning.` The interactive panel and bar are not live regions.
- Coalesce automatic updates; do not announce every debounce/spinner transition or read the whole diagnostic list. Announce failed checks once, without repeated alerts on subsequent renders.
- Meaning must be conveyed by words, not color alone. Verify text contrast of at least 4.5:1 and meaningful non-text contrast of 3:1. Warning color is an accent, not low-contrast body text.
- All interactive targets are at least 44 × 44 CSS px, including compact Lean controls; use supported sizing/layout rather than overriding component internals. Aim for 16 px readable text.
- Provide clear focus indicators and ensure neither bar nor panel obscures focused editor controls.

## Visual direction and Lyne use

Preserve the project's existing **Lean Off-Brand** theme. This redesign does not introduce Standard, Safety, another design system or new branding.

- Use a neutral surface, subtle top border and normal body typography. Avoid the current permanent charcoal strip with multiple colored pills.
- Use existing semantic tokens: background `--sbb-background-color-1` through `-4`, text `--sbb-color-*`, borders `--sbb-border-color-*`, and semantic error/warning/success roles. Verify each selected token and its contrast in the installed theme.
- Restrict severity color to a small accent or verified icon alongside explicit text. Success does not need a large green badge. No gradients or decorative palette.
- Use Lyne Angular buttons, loading indicator, form field and select for their corresponding interactions. Installed versions inspected: `@sbb-esta/lyne-angular` 22.12.1 and `@sbb-esta/lyne-elements` 5.15.0. Their relevant package entry points exist; exact component inputs/events must be verified before implementation.
- The dock is semantic layout, not a custom replacement for a Lyne dialog: a modal overlay would prevent the required edit-and-review workflow. Do not recreate dialog focus trapping in this region.
- Prefer text labels in the first version. Add icons only after verifying names locally; no invented icon names or Unicode symbols used as substitute controls.
- Use Lyne spacing and border tokens. Separate message, provenance and location through typography and spacing rather than dense tables or cards inside cards.

### Responsive behavior

- Let the bar wrap to two lines when needed: summary first, disclosure second. Do not reduce target size or hide severity meaning to fit.
- On narrow screens, use stacked diagnostic content and full-width filter controls. Long paths wrap without horizontal page scrolling.
- Size the workspace as editor + optional panel + bar, with the editor and list handling their own overflow. Account for browser viewport changes and safe-area insets.
- At 320 CSS px and 200% zoom, all controls and full diagnostic text remain reachable. No fixed-width four-column list and no panel positioned over the last editor fields.

## Scope

Included: summary and panel redesign, filtering, scoped results, explicit pending/stale/failure states, retry after failure, keyboard review, accessible announcements and responsive layout.

Not included: new lint/domain rules, changing severity policy, auto-fixes, new hint generation, export gating changes, dismissing diagnostics, search, resizable docks, persisted preferences, or editor-target navigation. Existing import/export feedback remains separate; do not duplicate it as diagnostics.

The state model requires supporting data-source changes; this is not a CSS-only redesign. In particular, the current services do not expose revision-aware freshness or retained failure state, and Fixture validation does not expose a pending state. Treat that work as part of the feature rather than simulating correctness in the template.

## Acceptance criteria

- [ ] The collapsed bar has one disclosure action; counts are non-interactive, correctly pluralized and omit zero severities.
- [ ] There is no last-message teaser, duplicate clean message, `error(s)` wording or false success before the latest relevant check completes.
- [ ] The non-modal dock allows continued editing, takes layout space and never covers focused editor controls.
- [ ] Full messages and available provenance/location are readable without hover, including long content on narrow screens.
- [ ] Rows do not imply unimplemented navigation or close the panel when clicked.
- [ ] Severity filtering works, preserves overall totals and distinguishes no matches from no diagnostics.
- [ ] Fixture and Advanced modes show only current-scope results with clear scope wording. The product owner has confirmed the scope decision above.
- [ ] Pending, running, completed, empty, stale and failed states are covered, including a failed first run, failed rerun, retry, rapid edits, out-of-order completion, mode changes and a newly loaded journey.
- [ ] Open state, filter, focus and scroll remain stable during live updates; resolving the last diagnostic leaves a useful empty state.
- [ ] Keyboard tests cover disclosure, closing/focus return, Escape, filter interaction and first/next/previous/wrapping F8 navigation.
- [ ] Screen-reader testing confirms concise settled announcements without rereading controls or the whole list.
- [ ] Manual checks cover 320 CSS px, 200% zoom, 44 px targets, reduced motion, light/dark theme behavior and contrast; automated accessibility checks supplement rather than replace them.
- [ ] Relevant client tests, type checking, lint, architecture checks and build pass when implemented. No implementation validation is claimed by this spec.

## Suggested usability validation

Give representative users a journey with multiple diagnostics and ask them to identify the highest-severity diagnostic, read its full location, filter to warnings and continue editing while reviewing results. Observe whether they understand what was checked, distinguish previous results from current ones, and expect any non-actionable row to navigate. Use those observations to refine the scope wording and panel density.
