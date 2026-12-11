// PROTOTYPE, throwaway. Variant A: one list of the Journey files, grouped by type, with the
// actions in a toolbar on top.
import { Component, computed, input, output, signal } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import type { SegmentReference } from '../../data-access';
import { JOURNEY_FILE_ROOTS, type ImportRow } from '../../domain';
import {
  describeDiagnostics,
  EMPTY_PRESET,
  formatSize,
  ROOT_LABELS,
  type AddPreset,
  type JourneyWarning,
} from './explorer-model';

@Component({
  imports: [SbbButton, SbbFormField, SbbSecondaryButton],
  selector: 'app-variant-a',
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
    details {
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
    table {
      width: 100%;
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
    }
    td {
      padding: 0.375rem 1rem;
      border-top: 1px solid var(--sbb-color-cloud);
      font-size: 0.875rem;
    }
    td.name {
      font-family: monospace;
      word-break: break-all;
    }
    td.lint {
      color: var(--sbb-color-error);
      white-space: nowrap;
    }
    td.missing {
      color: var(--sbb-color-error);
    }
    td.right {
      text-align: right;
      white-space: nowrap;
    }
    .source {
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
          <label for="explorer-a-search">Search the Journey files</label>
          <input id="explorer-a-search" [value]="query()" (input)="query.set(value($event))" />
        </sbb-form-field>
        <sbb-button size="s" icon-name="upload-small" (click)="pick.emit()"
          >Upload files</sbb-button
        >
        <sbb-secondary-button size="s" icon-name="plus-small" (click)="add.emit(emptyPreset)">
          Add Journey files
        </sbb-secondary-button>
        <sbb-secondary-button size="s" icon-name="trash-small" (click)="clear.emit()">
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
                  Add Journey files
                </sbb-secondary-button>
              }
            </li>
          }
        </ul>
      }

      @if (missing().length > 0) {
        <details open>
          <summary>
            Missing SegmentProfiles
            <span class="count">{{ missing().length }}</span>
          </summary>
          <table>
            @for (reference of missing(); track $index) {
              <tr>
                <td class="name">{{ reference.id }}</td>
                <td class="missing">
                  The JourneyProfile references version {{ reference.versionMajor }}.{{
                    reference.versionMinor
                  }}, and the Journey has no such file.
                </td>
                <td class="right">
                  <sbb-secondary-button size="s" (click)="add.emit(presetForSegment(reference.id))">
                    Create it
                  </sbb-secondary-button>
                </td>
              </tr>
            }
          </table>
        </details>
      }

      @for (group of groups(); track group.root) {
        <details [open]="group.rows.length <= 50 || query() !== ''">
          <summary>
            {{ group.label }}
            <span class="count">{{ group.rows.length }}</span>
            @if (group.problems > 0) {
              <span class="lint">{{ group.problems }} with errors or warnings</span>
            }
          </summary>
          <table>
            @for (row of group.rows; track row.fileName) {
              <tr>
                <td class="name">{{ row.fileName }}</td>
                <td class="source">
                  @if (row.sourceFile !== row.fileName) {
                    from {{ row.sourceFile }}
                  }
                </td>
                <td class="lint">{{ describeDiagnostics(row) }}</td>
                <td class="right">{{ formatSize(row.size) }}</td>
              </tr>
            }
          </table>
        </details>
      }
    }
  `,
})
export class VariantA {
  readonly rows = input.required<readonly ImportRow[]>();
  readonly references = input.required<readonly SegmentReference[]>();
  readonly warnings = input.required<readonly JourneyWarning[]>();

  readonly pick = output<void>();
  readonly add = output<AddPreset>();
  readonly clear = output<void>();

  protected readonly query = signal('');
  protected readonly describeDiagnostics = describeDiagnostics;
  protected readonly formatSize = formatSize;
  protected readonly emptyPreset = EMPTY_PRESET;
  protected readonly newJourney: AddPreset = {
    journeyProfile: true,
    trainCharacteristics: true,
    segmentIds: [],
  };

  protected readonly missing = computed(() =>
    this.references().filter((reference) => reference.fileName === undefined),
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
