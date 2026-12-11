// PROTOTYPE, throwaway. Variant D: the merge of A and C after the review. The empty state and the
// grouped list come from A, and the detail pane comes from C. The search and the actions are in
// one toolbar above everything. A click on a file opens its details next to the list, and a
// second click on it closes them.
import { Component, computed, input, output, signal } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import type { ProblemsByKey, SegmentReference } from '../../data-access';
import { JOURNEY_FILE_ROOTS, type ImportRow } from '../../domain';
import {
  describeDiagnostics,
  EMPTY_PRESET,
  ROOT_LABELS,
  type AddPreset,
  type JourneyWarning,
} from './explorer-model';

const PREVIEW_LINES = 60;
/** A group with more files than this starts collapsed. */
const OPEN_GROUP_LIMIT = 10;

@Component({
  imports: [SbbButton, SbbFormField, SbbSecondaryButton],
  selector: 'app-variant-d',
  host: { '(document:keydown.escape)': 'selected.set(undefined)' },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .start {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.5rem;
      margin-top: 2rem;
    }
    .start article {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.75rem;
      padding: 2rem;
      border: 1px solid var(--sbb-color-cloud);
      border-radius: 1rem;
      background: var(--sbb-color-white);
    }
    .start h2 {
      margin: 0;
      font-size: 1.5rem;
    }
    .start p {
      margin: 0;
      flex: 1;
      color: var(--sbb-color-4);
    }
    .toolbar {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .toolbar .search {
      flex: 1;
    }
    .danger {
      --sbb-button-color-default-text: var(--sbb-color-error);
      --sbb-button-color-default-border: var(--sbb-color-error);
      --sbb-button-color-hover-text: var(--sbb-color-white);
      --sbb-button-color-hover-background: var(--sbb-color-error);
      --sbb-button-color-hover-border: var(--sbb-color-error);
      --sbb-button-color-active-text: var(--sbb-color-white);
      --sbb-button-color-active-background: var(--sbb-color-error);
      --sbb-button-color-active-border: var(--sbb-color-error);
    }
    .warnings {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .warnings li {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.5rem 1rem;
      border-left: 4px solid var(--sbb-color-peach);
      background: color-mix(in srgb, var(--sbb-color-peach) 12%, transparent);
    }
    .warnings span {
      flex: 1;
    }
    .body {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 1.5rem;
      align-items: start;
    }
    .body.split {
      grid-template-columns: 26rem minmax(0, 1fr);
    }
    .groups {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      min-width: 0;
    }
    details,
    .pane {
      border: 1px solid var(--sbb-color-cloud);
      border-radius: 0.75rem;
      background: var(--sbb-color-white);
    }
    summary {
      display: flex;
      gap: 1rem;
      padding: 0.75rem 1rem;
      cursor: pointer;
      font-weight: bold;
      white-space: nowrap;
    }
    summary .count {
      font-weight: normal;
      color: var(--sbb-color-4);
    }
    summary .lint {
      margin-left: auto;
      font-weight: normal;
      color: var(--sbb-color-error);
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .files li {
      border-top: 1px solid var(--sbb-color-cloud);
    }
    .row {
      display: flex;
      align-items: center;
      gap: 1rem;
      width: 100%;
      min-height: 2.5rem;
      padding: 0.25rem 1rem;
      border: 0;
      background: none;
      font: inherit;
      font-size: 0.875rem;
      text-align: left;
      cursor: pointer;
    }
    .row:hover {
      background: var(--sbb-color-milk);
    }
    .row.selected {
      background: var(--sbb-color-cloud);
    }
    li:last-child .row {
      border-radius: 0 0 0.75rem 0.75rem;
    }
    div.row {
      cursor: default;
    }
    /* A long name stays on one line and fades out before what follows it. */
    .name {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      font-family: monospace;
      white-space: nowrap;
      mask-image: linear-gradient(to right, #000 calc(100% - 2.5rem), transparent);
    }
    .missing .name,
    .lint {
      color: var(--sbb-color-error);
    }
    .lint {
      white-space: nowrap;
    }
    .pane {
      position: sticky;
      top: 1rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
      min-width: 0;
      padding: 1.5rem;
    }
    .pane h2 {
      margin: 0;
      font-size: 1.25rem;
      word-break: break-all;
    }
    dl {
      display: grid;
      grid-template-columns: 8rem 1fr;
      gap: 0.25rem 1rem;
      margin: 0;
      font-size: 0.875rem;
    }
    dt {
      color: var(--sbb-color-4);
    }
    dd {
      margin: 0;
      word-break: break-all;
    }
    .problems li {
      padding: 0.375rem 0.75rem;
      border-left: 4px solid var(--sbb-color-error);
      margin-bottom: 0.375rem;
      font-size: 0.875rem;
    }
    .problems li.warning {
      border-color: var(--sbb-color-peach);
    }
    .hint {
      display: block;
      color: var(--sbb-color-4);
    }
    pre {
      margin: 0;
      padding: 1rem;
      overflow: auto;
      max-height: 28rem;
      border-radius: 0.5rem;
      background: var(--sbb-color-milk);
      font-size: 0.75rem;
    }
    .note {
      margin: 0;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
  `,
  template: `
    @if (rows().length === 0) {
      <div class="start">
        <article>
          <h2>Import files</h2>
          <p>
            Start from SFERA files you have: Journey files or ground-to-board messages. You see what
            each file yields before it enters the Journey.
          </p>
          <sbb-button icon-name="upload-small" (click)="pick.emit()">Choose files</sbb-button>
        </article>
        <article>
          <h2>New Journey</h2>
          <p>
            Start from nothing. Create a JourneyProfile, a TrainCharacteristics and the
            SegmentProfiles you need.
          </p>
          <sbb-button icon-name="plus-small" (click)="add.emit(newJourney)">
            Create a Journey
          </sbb-button>
        </article>
      </div>
    } @else {
      <div class="toolbar">
        <sbb-form-field class="search" size="s">
          <label for="explorer-d-search">Search the Journey files</label>
          <input id="explorer-d-search" [value]="query()" (input)="query.set(value($event))" />
        </sbb-form-field>
        <sbb-button size="s" icon-name="upload-small" (click)="pick.emit()">
          Upload more files
        </sbb-button>
        <sbb-secondary-button size="s" icon-name="plus-small" (click)="add.emit(emptyPreset)">
          Create more files
        </sbb-secondary-button>
        <sbb-secondary-button
          class="danger"
          size="s"
          icon-name="trash-small"
          (click)="clear.emit()"
        >
          Clear Journey
        </sbb-secondary-button>
      </div>

      @if (warnings().length > 0) {
        <ul class="warnings">
          @for (warning of warnings(); track warning.message) {
            <li>
              <span>{{ warning.message }}</span>
              @if (warning.add; as file) {
                <sbb-secondary-button size="s" (click)="add.emit(presetFor(file))">
                  Create it
                </sbb-secondary-button>
              }
            </li>
          }
        </ul>
      }

      <div class="body" [class.split]="selectedRow() !== undefined">
        <div class="groups">
          @if (missing().length > 0) {
            <details open>
              <summary>
                Missing SegmentProfiles
                <span class="count">{{ missing().length }}</span>
              </summary>
              <ul class="files">
                @for (reference of missing(); track $index) {
                  <li>
                    <div class="row missing">
                      <span class="name" [title]="reference.id">{{ reference.id }}</span>
                      <sbb-secondary-button
                        size="s"
                        (click)="add.emit(presetForSegment(reference.id))"
                      >
                        Create it
                      </sbb-secondary-button>
                    </div>
                  </li>
                }
              </ul>
            </details>
          }

          @for (group of groups(); track group.root) {
            <details [open]="group.rows.length <= openGroupLimit || query() !== ''">
              <summary>
                {{ group.label }}
                <span class="count">{{ group.rows.length }}</span>
                @if (group.problems > 0) {
                  <span class="lint">{{ group.problems }} with problems</span>
                }
              </summary>
              <ul class="files">
                @for (row of group.rows; track row.fileName) {
                  <li>
                    <button
                      type="button"
                      class="row"
                      [class.selected]="row.fileName === selected()"
                      [attr.aria-pressed]="row.fileName === selected()"
                      [title]="row.fileName"
                      (click)="toggle(row.fileName)"
                    >
                      <span class="name">{{ row.fileName }}</span>
                      <span class="lint">{{ describeDiagnostics(row) }}</span>
                    </button>
                  </li>
                }
              </ul>
            </details>
          }
          @if (groups().length === 0) {
            <p class="note">No Journey file matches the search.</p>
          }
        </div>

        @if (selectedRow(); as row) {
          <div class="pane">
            <h2>{{ row.fileName }}</h2>
            <dl>
              <dt>Type</dt>
              <dd>{{ row.root }}</dd>
              <dt>Source file</dt>
              <dd>{{ row.sourceFile }}</dd>
              @if (row.replaced; as replaced) {
                <dt>Replaced</dt>
                <dd>{{ replaced.fileName }}{{ replaced.edited ? ', which had edits' : '' }}</dd>
              }
            </dl>
            @if (selectedProblems().length > 0) {
              <ul class="problems">
                @for (problem of selectedProblems(); track $index) {
                  <li [class.warning]="problem.severity === 'warning'">
                    Line {{ problem.line }}: {{ problem.message }}
                    @if (problem.hint) {
                      <span class="hint">{{ problem.hint }}</span>
                    }
                  </li>
                }
              </ul>
            } @else {
              <p class="note">Lint reports nothing on this file.</p>
            }
            <pre>{{ preview() }}</pre>
          </div>
        }
      </div>
    }
  `,
})
export class VariantD {
  readonly rows = input.required<readonly ImportRow[]>();
  readonly references = input.required<readonly SegmentReference[]>();
  readonly warnings = input.required<readonly JourneyWarning[]>();
  readonly problems = input<ProblemsByKey>();
  /** The text of a Journey file as exported now. */
  readonly textOf = input.required<(fileName: string) => string | undefined>();

  readonly pick = output<void>();
  readonly add = output<AddPreset>();
  readonly clear = output<void>();

  protected readonly query = signal('');
  protected readonly selected = signal<string | undefined>(undefined);
  protected readonly describeDiagnostics = describeDiagnostics;
  protected readonly emptyPreset = EMPTY_PRESET;
  protected readonly openGroupLimit = OPEN_GROUP_LIMIT;
  protected readonly newJourney: AddPreset = {
    journeyProfile: true,
    trainCharacteristics: true,
    segmentIds: [],
  };

  protected readonly missing = computed(() =>
    this.references().filter(
      (reference) =>
        reference.fileName === undefined &&
        reference.id.toLowerCase().includes(this.query().trim().toLowerCase()),
    ),
  );

  protected readonly groups = computed(() => {
    const query = this.query().trim().toLowerCase();
    const rows = this.rows().filter((row) =>
      [row.fileName ?? '', row.sourceFile].some((name) => name.toLowerCase().includes(query)),
    );
    return JOURNEY_FILE_ROOTS.map((root) => {
      const ofRoot = rows.filter((row) => row.root === root);
      return {
        root,
        label: ROOT_LABELS[root],
        rows: ofRoot,
        problems: ofRoot.filter((row) => describeDiagnostics(row) !== '').length,
      };
    }).filter((group) => group.rows.length > 0);
  });

  /** Nothing once the selected file left the Journey, so the list takes the full width again. */
  protected readonly selectedRow = computed(() =>
    this.rows().find((row) => row.fileName === this.selected()),
  );

  protected readonly selectedProblems = computed(
    () => this.problems()?.get(this.selected() ?? '\u0000') ?? [],
  );

  protected readonly preview = computed(() => {
    const fileName = this.selected();
    const lines = (fileName === undefined ? '' : (this.textOf()(fileName) ?? '')).split('\n');
    return lines.length > PREVIEW_LINES
      ? [...lines.slice(0, PREVIEW_LINES), `… ${lines.length - PREVIEW_LINES} more lines`].join(
          '\n',
        )
      : lines.join('\n');
  });

  /** A click on the selected file closes its details. */
  protected toggle(fileName: string | undefined): void {
    this.selected.update((selected) => (selected === fileName ? undefined : fileName));
  }

  protected presetFor(file: 'journeyProfile' | 'trainCharacteristics'): AddPreset {
    return { ...EMPTY_PRESET, [file]: true };
  }

  protected presetForSegment(id: string): AddPreset {
    return { ...EMPTY_PRESET, segmentIds: [id] };
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
}
