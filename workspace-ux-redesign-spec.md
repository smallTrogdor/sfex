# Workspace UX redesign (Fixture mode)

Status: proposed; not implemented. Related: [`docs/specs/lint-status-bar-redesign.md`](./docs/specs/lint-status-bar-redesign.md) (owns the status bar), [`docs/specs/timeline-editor.md`](./docs/specs/timeline-editor.md), [`timeline-dnd-spec.md`](./timeline-dnd-spec.md).

## Goal

Make the Fixture workspace answer, at a glance:

1. What am I editing, and is it valid?
2. What is the next thing I should do?
3. Where do I edit the thing I just selected?

Show what the current task needs, and disclose the rest on demand. Keep the layout stable so people build spatial memory.

### Assumptions

- Users are rail-operations specialists on a desktop. Touch, keyboard-only use and 200% zoom must still work.
- Interface language stays English.
- These are design assumptions drawn from the code and a screenshot (`img.png`), not research findings. Validate with representative users.
- Stack stays Lyne (Lean, Off-Brand theme) via `@sbb-esta/lyne-angular`. No new design system.

## Current problems

Evidence: `img.png` (≈1440 px wide, empty Journey Profile) and the sources under `client/src/app/workspace/`.

### Structure and hierarchy

- **Wall of inputs.** An empty workspace shows ~20 inputs at once in the left column. Most are optional (TAF/TAP, overrides, brake series). Nothing says which fields are required.
- **No visual grouping.** Sections are flat `fieldset`s separated only by gap. Panel titles are inconsistent: bold legend (left), uppercase grey `h2` (right), plain `h3` (Segments).
- **Dead space.** The timeline is a small dashed box with a large blank area below it. The three columns have unrelated heights and scroll behaviours (sticky right column, `65vh` inner scroll in the timeline, static left column).
- **Pairs of items fight for attention.** Two dark-blue primary buttons ("Add first point", "Add brake series") share one screen, while "Add ASR" and "Add bracket station" use a third dashed ghost style. Lyne guidance: one primary action per section.
- **The header mixes concepts.** Mode toggle (Fixture / Advanced), document identity, and file actions (New / Import / Export / Copy JP) sit in one row without separation. "Fixture" and "Advanced" are internal jargon with no explanation of the difference.

### Feedback

- **The same problem is reported twice, in two forms.** The yellow "Provide either an OTN or a TAF/TAP identifier" notification and the black status bar "1 error(s) Element 'JourneyProfile': Missing child element(s). Expected is ( TrainIdentification )." describe one issue. The second is raw XSD text the user cannot act on.
- **Errors are far from fields.** Validation appears in banners (top of the column, top of the page, bottom bar), not at the field.
- **Banner pile-up.** `switchError`, `toast` and import warnings each render as a full-width notification above the content. They push the layout down and cannot be dismissed. Toasts are not toasts.
- **Heavy status bar.** The saturated black bar with a red pill is the loudest element on screen even for an empty document. Details in the status bar spec.

### Forms

- **Native date inputs render in the browser locale** (`TT.MM.JJJJ`) while all labels are English.
- **Defaults hide state.** "Braked weight percentage" shows `0` rather than empty, so "unset" and "zero" are indistinguishable.
- **Truncated labels and stacked fields.** The 14 rem column is too narrow for the `auto-fit minmax(10rem, 1fr)` grid to ever make two columns reliably; labels such as "OTN Operational Train Number" clip. Segments rows use a 5-column grid inside a ~16 rem aside.
- **Raw codes in labels.** "OTN", "TAF/TAP", "SP zone", "TCRef", "SP_Direction", "ASR". Fine for experts, but never explained.

### Timeline

- **Four controls per row** (drag handle, up, down, delete) doing overlapping jobs (two reorder affordances). The drag handle is a text glyph `⠿`.
- **"Add point" reveals a row of six kind buttons**, rather than a single choice menu.
- No column headers: row shape (`kind | km | summary`) must be inferred.

### Responsiveness

- One layout (`minmax(14rem,1fr) 2fr minmax(16rem,1fr)`). No behaviour defined for narrow screens or 200% zoom, where three columns cannot fit.

## Lyne components used

All are in the Lyne Angular component set (see the `lyne` skill's `references/components.md`). Check each wrapper's exports and registration locally while implementing; do not build lookalikes.

| Need | Component |
| --- | --- |
| Panel surface | Card / Container, wrapped once in `shared/ui` |
| Train groups | Accordion, Expansion Panel |
| View switch | Toggle |
| Dates | Date input, Datepicker |
| Row and add-point menus | Menu |
| Type labels | Tag or Chip |
| Transient feedback | Toast |
| Persistent status | Notification, Message (empty states) |
| Small-screen Train sheet | Dialog |
| Skip link | Skiplink List |
| Separators | Divider |

## Proposed experience

### 1. Page frame

Four stacked regions, top to bottom:

| Region       | Content                                                  | Behaviour                                     |
| ------------ | -------------------------------------------------------- | --------------------------------------------- |
| Header       | Brand · New · Import · Export · Copy JP                  | Fixed. Document actions only.                  |
| Context bar  | Journey identity · view switch · lint summary            | Fixed under the header.                        |
| Content      | Panels (see §3)                                          | The only vertical scroll region in the page.   |
| Status bar   | Defined in `docs/specs/lint-status-bar-redesign.md`                 | Fixed. Quiet by default.                       |

Content has `max-inline-size: 120rem`, centred, with horizontal padding from one layout token (see §9).

### 2. Context bar (new)

One row answering "what am I editing and is it ok?":

- **Identity chip** (left). Shows `OTN 85 · 1234 · 14 Jan 2025` or `TAF/TAP …`; when empty, shows **"Untitled journey"** with a muted "Add train identification" link that focuses the first required field.
- **View switch** (centre). Lyne **Toggle** (`sbb-toggle`) with two options labelled **"Guided"** and **"Full SFERA"**, with a short description in a tooltip/help text: _Guided: edit the train, timeline and segments. Full SFERA: edit the raw Journey Profile, Segment Profiles and Train Characteristics._ Rename of the user-facing label only; code and domain keep "fixture" / "advanced" until the glossary is updated (`GLOSSARY.md` decision required).
- **Validation summary** (right). `✓ Valid` / `2 errors · 1 warning`. A button that opens the diagnostics disclosure owned by the status bar spec. Not a second implementation.

The header loses the mode toggle and identity label.

### 3. Fixture layout

Panels are surfaces, not floating sections. Every panel has a header (title, optional count, optional actions) and a body, using one shared panel style (§9).

Panels: **Train** (left), **Timeline** (centre), **Details** (right, contains **Inspector** and **Segments** as two stacked panels).

Breakpoints are Lyne's (`@sbb-esta/lyne-elements` tokens `--sbb-breakpoint-*`; Sass `@include mq($from: …)`):

| Lyne breakpoint | Width           | Layout                                                                                                                                     |
| --------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `zero`          | 0 – 599 px      | Single column. A tab group switches between **Timeline**, **Train**, **Details**. Timeline is the default tab. No sticky panels.            |
| `small`         | 600 – 1023 px   | Two columns: Timeline (`1fr`) + Details (`minmax(0, 20rem)`). **Train** is reached through a "Train" button in the context bar that opens a side sheet (Lyne **Dialog**). |
| `large`         | 1024 – 1439 px  | Three columns: Train `minmax(16rem, 20rem)` · Timeline `minmax(0, 1fr)` · Details `minmax(18rem, 24rem)`.                                  |
| `ultra`         | ≥ 1440 px       | Same three columns, wider caps: Train `22rem`, Details `28rem`; content centred up to `120rem`.                                            |

Rules:

- Only the Content region scrolls the page. Panels do not set their own `max-block-size` except the Timeline list, which grows to fill the viewport (`flex: 1; min-block-size: 0`) and scrolls inside itself so the footer stays visible.
- Details is `position: sticky` from `large` up, with one shared top offset (`--workspace-sticky-top`: header height + context bar height). No other panel is sticky.
- No breakpoint hides function; it only moves it. 200% zoom at 1280 px lands in `small` and must remain fully usable.
- Raw `px` media queries are forbidden; use Lyne breakpoint tokens/mixins.

### 4. Train panel

Convert the form to an accordion of four groups. Use the Lyne **Accordion** with **Expansion Panel** (`sbb-accordion`, `sbb-expansion-panel`).

1. **Identification** (open by default)
   - Infrastructure manager ID (moves here from its own floating field).
   - Two sub-groups with visible headings: **Operational train number** (company, number, start date) and **TAF/TAP** (core ID, variant, timetable year, start date).
   - Support text under the sub-group headings: _Provide an operational train number, a TAF/TAP identifier, or both._
   - The validation problem is shown on the group and the affected fields (see §7), not as a banner.
2. **Brakes** — brake series (series + braked weight %) and "Other brake series" as a compact list with inline add (same pattern as Segments, §6). Braked weight defaults to **empty** with placeholder `e.g. 115`, not `0`. Confirm the domain allows "unset" (`workspace/domain`).
3. **Overrides** — train length (m), train weight (t), max speed (km/h), RU ID. Each with unit shown in the suffix or label. Collapsed by default. Header summary shows count of set overrides (`2 set`).
4. **Versions** — replaces "Advanced identifiers". Collapsed by default. Labels spelled out: "Segment Profile version (major / minor)", "Train Characteristics version (major / minor)".

Collapsed headers show a one-line summary and a state icon: required-missing (error), complete, or none. This lets the user see which section needs attention without expanding it.

Dates: use Lyne **Date input** with **Datepicker** (`sbb-date-input`, `sbb-datepicker`) and an explicit format hint `DD.MM.YYYY`, rather than the native `type="date"`, so format and locale are consistent with the rest of the UI.

### 5. Timeline panel

- Header: title "Timeline", count (`12 points`), primary action **Add point** (the only primary in the panel). Empty state replaces the dashed box (§8).
- Column header row (visually muted, hidden below `small`): `Type · Kilometre · Details`.
- Row = `drag handle · type tag · kilometre · summary · overflow menu`.
  - Drag handle is a Lyne icon button with an accessible name (`dragbar-small`, per `timeline-editor.md`). Keyboard reorder stays as specified there.
  - **Up/down buttons are removed.** Keyboard users reorder through the handle; the existing live-region announcements remain. Delete and any future row action live in the overflow menu (Lyne **Menu** (`sbb-menu`)). If a point is referenced by a segment, **Delete** is disabled in the menu with the reason as visible menu text, not only a `title`.
  - Type shown as a Lyne **Tag** or **Chip** (pick one during step 6) with consistent mapping; red stays reserved for the service-point/error semantics defined by the active theme (don't use red for decoration).
- **Add point**: one button opening a menu of the six kinds, each with an icon and a one-line description. The inline row of six buttons is removed.
- Selecting a row opens it in the Inspector and gives the row a visible selected state that does not rely on colour alone (e.g. leading bar plus background).
- Row min height 44 px for touch targets.

### 6. Inspector and Segments panels

**Inspector**

- Header: point type tag + position label. Close button (as today).
- Body order: **context first** (Owning segment, read-only), then **Position** group (local position, segment length), then kind-specific fields.
- Empty state: see §8.

**Segments**

- Two panels or two collapsible sections: **Speed restrictions** (ASR) and **Bracket stations**. Spell out "ASR" once: _Additional speed restrictions (ASR)_.
- Saved items render as **summary rows**, not as permanent forms: `Start point → End point · 60 km/h · Reason`, with an overflow menu (Edit, Delete). Start/end labels reuse the timeline's point label so the user recognises them.
- Edit and Add open the same inline form (Start, End, Speed, Reason) in place of the row. Save is the primary action of that form, Cancel is secondary. At most one form is open at a time.
- **Add** is a secondary button in the section header, not beneath the list. When fewer than two points exist it is disabled with visible help text: _Add at least two timeline points first._
- Form fields use a two-column grid at `large`+ and stack at `small` and below, so labels never truncate.

### 7. Validation and feedback

- **Field-level.** Show errors in the form field's error slot, using actionable text (`Enter an operational train number or a TAF/TAP core ID`). Fields stay editable and keep their value.
- **Group-level.** An accordion header or panel header shows an error icon when any child is invalid.
- **Plain-language mapping.** Diagnostics shown to the user get a human title and, where possible, a "Go to field" action. The raw XSD / lint message stays available under "Technical details". Mapping lives in the data-access/domain layer next to the existing diagnostic model; scope and navigation behaviour belong to `docs/specs/lint-status-bar-redesign.md`.
- **One source per problem.** Remove the standalone yellow identification notification once field-level errors exist, so the same problem is not shown in several forms.
- **Transient messages** (import success, copy, export) use a Lyne **Toast** (`sbb-toast`) (bottom, above the status bar), auto-dismiss after ~5 s for success, persistent with a dismiss button for errors. `aria-live="polite"` for success, `role="alert"` for errors.
- **Import warnings** become a dismissible notification inside the Content region, collapsed to `Imported with N warnings · Show details`.
- **Switch-view errors** (`Cannot switch to Guided: …`) show as a notification on the context bar, tied to the view switch, until the next switch attempt.

### 8. Empty states

Fixture view with no content shows the form-heavy layout today. Replace with:

- **No journey at all** (fresh load): a single centred empty state with two actions: primary **New journey**, secondary **Import file**. Hide Train/Details panels until a journey exists. (`New` is no longer needed in the header while this is visible.)
- **Journey exists, no timeline points**: Timeline empty state with a short sentence (_Timeline points are the signals, balises, service points and other elements along the route._) and a primary **Add first point**. Train panel is shown as usual.
- **Inspector, nothing selected**: _Select a point in the timeline to edit its details._ with an icon.
- **Segments, no items**: _No speed restrictions yet._ One line, plus the Add button already in the header.

Each empty state has exactly one primary action.

### 9. Tokens and consistency

Introduce a small set of workspace-level custom properties in the shell (`workspace-page.scss`), derived from Lyne tokens, and consume them in all panels:

| Token                        | Value (Lyne token)                          |
| ---------------------------- | ------------------------------------------- |
| `--workspace-gutter`         | `--sbb-spacing-responsive-s`                |
| `--workspace-panel-gap`      | `--sbb-spacing-fixed-3x`                    |
| `--workspace-panel-padding`  | `--sbb-spacing-fixed-4x`                    |
| `--workspace-panel-radius`   | `--sbb-border-radius-4x`                    |
| `--workspace-panel-surface`  | `--sbb-background-color-1`                  |
| `--workspace-panel-border`   | `--sbb-border-color-4`                      |
| `--workspace-sticky-top`     | header height + context bar height          |

Spacing steps: panel gap `3x`, between groups inside a panel `4x`, between fields `3x`, between inline controls `1x`–`2x`. Use semantic colour tokens (`--sbb-color-*`, `--sbb-background-color-*`), not named palette colours such as `--sbb-color-metal`, `--sbb-color-milk`, `--sbb-color-cloud`, so dark mode and themes work. Verify each token exists in the installed version before use.

Whether the panel surface is a shared UI component is an architecture decision: a business-independent `panel` under `shared/ui` is allowed by `frontend-architecture.md`. Prefer that to repeating styles in six SCSS files.

### 10. Accessibility

- Each panel is a landmark (`section` with `aria-labelledby` pointing to its title). Heading levels: page `h1` (visually hidden: "Journey editor"), panel titles `h2`, groups `h3`.
- Add a skip link to the Content region.
- 44 × 44 px targets for row actions, overflow menus and the drag handle.
- Focus order follows reading order: header → context bar → Train → Timeline → Details → status bar. Switching Timeline selection does not move focus into the Inspector unless the user presses Enter on the row.
- Closing a sheet/menu returns focus to its trigger.
- Selected, error and disabled states are communicated by text/icon as well as colour.
- Verify at 200% zoom and at each Lyne breakpoint with keyboard only.

## Delivery plan

Each step ships on its own and leaves the app consistent.

1. **Tokens and panel component** (§9). No visual change beyond panel surfaces.
2. **Layout and breakpoints** (§1, §3). Replace the grid; add `zero`/`small` behaviours.
3. **Context bar and header split** (§2). Move mode switch and identity; rename user-facing labels after the glossary decision.
4. **Empty states** (§8).
5. **Train accordion and field-level validation** (§4, §7). Remove the identification banner.
6. **Timeline row and Add point menu** (§5).
7. **Inspector and Segments summary rows** (§6).
8. **Toasts and import-warning handling** (§7).
9. **Accessibility pass and screenshots at each Lyne breakpoint.**

The status bar changes follow `docs/specs/lint-status-bar-redesign.md` and are independent.

## Acceptance criteria

- At 1440 × 900 with an empty journey, the screen shows one centred empty state with one primary action. Nothing else competes with it.
- With a new journey, no more than one group (Identification) is expanded in the Train panel, and every collapsed group shows a summary.
- No screen shows two primary buttons within the same panel or empty state.
- Each validation problem appears once in the form (at the field/group), and once in the diagnostics list. The raw XSD text is not shown outside "Technical details".
- Timeline rows contain at most a drag handle, a tag, kilometre, summary and one menu button.
- The layout works with no horizontal scroll and no hidden functionality at 360, 800, 1100, 1440 and 1920 px, and at 200% zoom on a 1280 px window. Media queries use Lyne breakpoint tokens only.
- All interactive targets are ≥ 44 px; all controls are keyboard-operable; automated axe checks pass on each state in §8.
- Existing behaviour is preserved: drag reorder with keyboard parity, referenced-point delete protection, mode switching round-trip. Existing specs pass; new specs cover the context bar, menu actions, summary/edit rows and field-level errors.
- Architecture checks pass (`frontend-architecture.md`): the context bar belongs to the shell, panels to features, the panel surface to `shared/ui`.

## Open questions

1. Naming: are "Guided" / "Full SFERA" acceptable, or does the team want to keep "Fixture" / "Advanced"? Needs a `GLOSSARY.md` decision.
2. May braked-weight percentage be unset in the domain model?
3. Does the product need a persistent "unsaved changes" indicator? Not covered here; the app has no persistence today.
4. Which rail users should validate the Guided / Full SFERA distinction before the rename ships?
