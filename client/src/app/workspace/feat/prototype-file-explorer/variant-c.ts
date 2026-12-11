// PROTOTYPE, throwaway. Variant C: a narrow list of the Journey files on the left and a pane on
// the right. The pane shows the Journey, the selected file, or the Add Journey files form, which
// the parent projects into it. Nothing opens in a dialog except the upload.
import { Component, computed, input, output, signal } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFileSelectorDropzone } from '@sbb-esta/lyne-angular/file-selector';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import type {
  SbbFileChangeEvent,
  SbbFileSelectorDropzoneElement,
} from '@sbb-esta/lyne-elements/file-selector.pure.js';
import type { ProblemsByKey, SegmentReference } from '../../data-access';
import { JOURNEY_FILE_ROOTS, type ImportRow, type JourneyFileRoot } from '../../domain';
import {
  describeDiagnostics,
  EMPTY_PRESET,
  formatSize,
  ROOT_LABELS,
  type AddPreset,
  type JourneyWarning,
} from './explorer-model';

const PREVIEW_LINES = 60;

@Component({
  imports: [SbbButton, SbbFileSelectorDropzone, SbbFormField, SbbSecondaryButton],
  selector: 'app-variant-c',
  styles: `
    :host {
      display: grid;
      grid-template-columns: 24rem 1fr;
      gap: 1.5rem;
      align-items: start;
    }
    .list,
    .pane {
      border: 1px solid var(--sbb-color-cloud);
      border-radius: 0.75rem;
      background: var(--sbb-color-white);
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      padding: 1rem;
      max-height: calc(100vh - 10rem);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 0.375rem;
    }
    .chips button {
      padding: 0.125rem 0.625rem;
      border: 1px solid var(--sbb-color-cloud);
      border-radius: 1rem;
      background: none;
      font: inherit;
      font-size: 0.8125rem;
      cursor: pointer;
    }
    .chips button.on {
      border-color: var(--sbb-color-charcoal);
      background: var(--sbb-color-charcoal);
      color: var(--sbb-color-white);
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .files {
      overflow: auto;
    }
    .files button {
      display: flex;
      gap: 0.5rem;
      width: 100%;
      padding: 0.375rem 0.5rem;
      border: 0;
      border-radius: 0.375rem;
      background: none;
      font-family: monospace;
      font-size: 0.8125rem;
      text-align: left;
      word-break: break-all;
      cursor: pointer;
    }
    .files button:hover {
      background: var(--sbb-color-milk);
    }
    .files button.selected {
      background: var(--sbb-color-cloud);
    }
    .files .mark {
      margin-left: auto;
      color: var(--sbb-color-error);
      font-family: inherit;
      white-space: nowrap;
    }
    .files .missing {
      color: var(--sbb-color-error);
    }
    .pane {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      min-height: 20rem;
      padding: 1.5rem;
    }
    .pane h2 {
      margin: 0;
      font-size: 1.25rem;
      word-break: break-all;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }
    dl {
      display: grid;
      grid-template-columns: 10rem 1fr;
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
    .problems li,
    .warnings li {
      padding: 0.375rem 0.75rem;
      border-left: 4px solid var(--sbb-color-error);
      margin-bottom: 0.375rem;
      font-size: 0.875rem;
    }
    .problems li.warning,
    .warnings li {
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
      max-height: 24rem;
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
    <div class="list">
      @if (rows().length === 0) {
        <sbb-file-selector-dropzone
          multiple
          titleContent="Drop files"
          accessibilityLabel="Upload Journey files or ground-to-board messages"
          (fileChanged)="takeFromDropzone($event)"
        />
        <p class="note">The Journey has no files.</p>
      } @else {
        <sbb-form-field size="s">
          <label for="explorer-c-search">Search</label>
          <input id="explorer-c-search" [value]="query()" (input)="query.set(value($event))" />
        </sbb-form-field>
        <div class="chips">
          <button type="button" [class.on]="type() === 'all'" (click)="type.set('all')">
            All {{ rows().length }}
          </button>
          @for (option of types(); track option.root) {
            <button
              type="button"
              [class.on]="type() === option.root"
              (click)="type.set(option.root)"
            >
              {{ option.label }} {{ option.count }}
            </button>
          }
        </div>
        <ul class="files">
          @for (reference of missing(); track $index) {
            <li>
              <button
                type="button"
                class="missing"
                (click)="add.emit(presetForSegment(reference.id))"
              >
                {{ reference.id }}
                <span class="mark">missing, create</span>
              </button>
            </li>
          }
          @for (row of listed(); track row.fileName) {
            <li>
              <button
                type="button"
                [class.selected]="row.fileName === selected()"
                (click)="selected.set(row.fileName)"
              >
                {{ row.fileName }}
                <span class="mark">{{ describeDiagnostics(row) }}</span>
              </button>
            </li>
          }
        </ul>
      }
    </div>

    <div class="pane">
      @if (adding()) {
        <h2>Add Journey files</h2>
        <ng-content />
      } @else if (selectedRow(); as row) {
        <h2>{{ row.fileName }}</h2>
        <div class="actions">
          <sbb-secondary-button size="s" (click)="selected.set(undefined)">
            Back to the Journey
          </sbb-secondary-button>
        </div>
        <dl>
          <dt>Type</dt>
          <dd>{{ row.root }}</dd>
          <dt>Source file</dt>
          <dd>{{ row.sourceFile }}</dd>
          <dt>Size when it entered</dt>
          <dd>{{ formatSize(row.size) }}</dd>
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
      } @else {
        <h2>{{ trainNumber() ? 'Train ' + trainNumber() : 'Journey' }}</h2>
        @if (rows().length === 0) {
          <p class="note">
            Drop files on the left, or start a Journey from nothing. The form opens here.
          </p>
        } @else {
          <p class="note">{{ rows().length }} Journey files. Select one to see its details.</p>
        }
        <div class="actions">
          <sbb-button size="m" icon-name="upload-small" (click)="pick.emit()">
            Upload files
          </sbb-button>
          <sbb-secondary-button
            size="m"
            icon-name="plus-small"
            (click)="add.emit(rows().length === 0 ? newJourney : emptyPreset)"
          >
            {{ rows().length === 0 ? 'New Journey' : 'Add Journey files' }}
          </sbb-secondary-button>
          @if (rows().length > 0) {
            <sbb-secondary-button size="m" icon-name="trash-small" (click)="clear.emit()">
              Clear Journey
            </sbb-secondary-button>
          }
        </div>
        @if (warnings().length > 0) {
          <ul class="warnings">
            @for (warning of warnings(); track warning.message) {
              <li>
                {{ warning.message }}
                @if (warning.hint) {
                  <span class="hint">{{ warning.hint }}</span>
                }
              </li>
            }
          </ul>
        }
      }
    </div>
  `,
})
export class VariantC {
  readonly rows = input.required<readonly ImportRow[]>();
  readonly references = input.required<readonly SegmentReference[]>();
  readonly warnings = input.required<readonly JourneyWarning[]>();
  readonly problems = input<ProblemsByKey>();
  /** The text of a Journey file as exported now. */
  readonly textOf = input.required<(fileName: string) => string | undefined>();
  readonly trainNumber = input<string>();
  /** Whether the pane shows the projected Add Journey files form. */
  readonly adding = input(false);

  readonly pick = output<void>();
  readonly files = output<readonly File[]>();
  readonly add = output<AddPreset>();
  readonly clear = output<void>();

  protected readonly query = signal('');
  protected readonly type = signal<'all' | JourneyFileRoot>('all');
  protected readonly selected = signal<string | undefined>(undefined);
  protected readonly describeDiagnostics = describeDiagnostics;
  protected readonly formatSize = formatSize;
  protected readonly emptyPreset = EMPTY_PRESET;
  protected readonly newJourney: AddPreset = {
    journeyProfile: true,
    trainCharacteristics: true,
    segmentIds: [],
  };

  protected readonly types = computed(() =>
    JOURNEY_FILE_ROOTS.map((root) => ({
      root,
      label: ROOT_LABELS[root],
      count: this.rows().filter((row) => row.root === root).length,
    })).filter((option) => option.count > 0),
  );

  protected readonly listed = computed(() => {
    const type = this.type();
    const query = this.query().trim().toLowerCase();
    return this.rows()
      .filter((row) => type === 'all' || row.root === type)
      .filter((row) => (row.fileName ?? '').toLowerCase().includes(query));
  });

  protected readonly missing = computed(() =>
    this.type() === 'all' || this.type() === 'SegmentProfile'
      ? this.references().filter((reference) => reference.fileName === undefined)
      : [],
  );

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

  protected presetForSegment(id: string): AddPreset {
    return { ...EMPTY_PRESET, segmentIds: [id] };
  }

  protected takeFromDropzone(event: SbbFileChangeEvent): void {
    const files = [...event.files];
    (event.target as SbbFileSelectorDropzoneElement).files = [];
    this.files.emit(files);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
}
