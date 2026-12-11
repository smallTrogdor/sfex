import { Component, computed, input, signal } from '@angular/core';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbOption } from '@sbb-esta/lyne-angular/option';
import { SbbSelect } from '@sbb-esta/lyne-angular/select';
import { SbbTableWrapper } from '@sbb-esta/lyne-angular/table';
import { SbbTag, SbbTagGroup } from '@sbb-esta/lyne-angular/tag';
import type { SbbTagElement } from '@sbb-esta/lyne-elements/tag.pure.js';
import {
  hasIncompatibleSferaVersion,
  JOURNEY_FILE_ROOTS,
  needsAttention,
  SFERA_VERSION,
  type ImportRow,
  type ImportRowStatus,
  type JourneyFileRoot,
  type SkipReason,
} from '../../../../domain';

type Filter = 'all' | 'attention';
type TypeFilter = 'all' | JourneyFileRoot;

const STATUS_RANK: Record<ImportRowStatus, number> = {
  skipped: 0,
  inJourney: 1,
  outOfJourney: 2,
};
const STATUS_LABEL: Record<ImportRowStatus, string> = {
  skipped: 'Skipped',
  inJourney: 'In Journey',
  outOfJourney: 'Not in Journey',
};

/**
 * One row per Journey file, with the Source file it came from, and one row per Skipped source
 * file. The rows that need attention come first, and within them the Skipped source files. Then
 * the rows go by status, by type and the SegmentProfiles in journey order. The note says what the
 * row holds beyond its Journey file.
 */
@Component({
  imports: [SbbFormField, SbbOption, SbbSelect, SbbTableWrapper, SbbTag, SbbTagGroup],
  selector: 'app-import-summary',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sbb-spacing-fixed-3x);
    }
    .filters {
      display: flex;
      align-items: center;
      gap: var(--sbb-spacing-fixed-4x);
    }
    .search {
      width: 18rem;
    }
    .type {
      width: 16rem;
      margin-inline-start: auto;
    }
    .attention {
      color: var(--sbb-color-error);
      font-weight: 700;
    }
    table {
      width: 100%;
      font-variant-numeric: tabular-nums;
    }
    td {
      white-space: nowrap;
    }
    .file {
      font-family: var(--sbb-typo-font-family-monospace, monospace);
    }
    .source {
      color: var(--sbb-color-4);
    }
    .note {
      width: 100%;
      white-space: normal;
    }
    tr.skipped td {
      background: color-mix(in srgb, var(--sbb-color-error) 7%, transparent);
    }
    .dot {
      display: inline-block;
      width: 0.5rem;
      height: 0.5rem;
      border-radius: 50%;
    }
    .dot.inJourney {
      background: var(--sbb-color-success);
    }
    .dot.outOfJourney {
      background: var(--sbb-color-4);
    }
    .dot.skipped {
      background: var(--sbb-color-error);
    }
    .count {
      margin: 0;
      color: var(--sbb-color-4);
    }
  `,
  template: `
    <div class="filters">
      <sbb-form-field class="search" size="s">
        <label for="import-search">Search files</label>
        <input #search id="import-search" type="search" (input)="query.set(search.value)" />
      </sbb-form-field>
      <sbb-tag-group size="s" accessibilityLabel="Show files" (input)="chooseFilter($event)">
        @for (chip of chips(); track chip.filter) {
          <sbb-tag [value]="chip.filter" [checked]="chip.filter === filter()">
            {{ chip.label }}
            <span slot="amount" [class.attention]="chip.filter === 'attention' && chip.count > 0">{{
              chip.count
            }}</span>
          </sbb-tag>
        }
      </sbb-tag-group>
      <sbb-form-field class="type" size="s" borderless>
        <label for="import-type">Type</label>
        <sbb-select id="import-type" [value]="type()" (change)="chooseType($event)">
          <sbb-option value="all">All types</sbb-option>
          @for (option of typeOptions(); track option.type) {
            <sbb-option [value]="option.type">{{ option.type }} ({{ option.count }})</sbb-option>
          }
        </sbb-select>
      </sbb-form-field>
    </div>

    <sbb-table-wrapper>
      <table class="sbb-table sbb-table-s">
        <thead>
          <tr>
            <th><span class="sbb-screen-reader-only">Status</span></th>
            <th>Type</th>
            <th>File</th>
            <th>Source file</th>
            <th class="sbb-table-align-end">Size</th>
            <th>Diagnostics</th>
            <th>Note</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track $index) {
            <tr [class]="row.status">
              <td>
                <span class="dot" [class]="row.status" aria-hidden="true"></span>
                <span class="sbb-screen-reader-only">{{ statusLabel[row.status] }}</span>
              </td>
              <td>{{ row.root }}</td>
              <td class="file">{{ row.fileName }}</td>
              <td class="file source">{{ row.sourceFile }}</td>
              <td class="sbb-table-align-end">{{ formatSize(row.size) }}</td>
              <td>{{ describeDiagnostics(row) }}</td>
              <td class="note">{{ describeNote(row) }}</td>
            </tr>
          }
        </tbody>
      </table>
    </sbb-table-wrapper>

    <p class="count">{{ countLine() }}</p>
  `,
})
export class ImportSummary {
  /** Every row, Journey files in the Journey's order first. */
  readonly importRows = input.required<readonly ImportRow[]>();

  protected readonly filter = signal<Filter>('all');
  protected readonly type = signal<TypeFilter>('all');
  protected readonly query = signal('');
  protected readonly statusLabel = STATUS_LABEL;
  protected readonly describeNote = describeNote;
  protected readonly describeDiagnostics = describeDiagnostics;
  protected readonly formatSize = formatSize;

  protected readonly chips = computed(() => {
    const rows = this.importRows();
    return [
      { filter: 'all', label: 'All', count: rows.length },
      { filter: 'attention', label: 'Needs attention', count: rows.filter(needsAttention).length },
    ] as const;
  });

  protected readonly typeOptions = computed(() =>
    JOURNEY_FILE_ROOTS.map((type) => ({
      type,
      count: this.importRows().filter((row) => row.root === type).length,
    })),
  );

  protected readonly rows = computed(() => {
    const filter = this.filter();
    const type = this.type();
    const query = this.query().trim().toLowerCase();
    return this.importRows()
      .filter((row) => filter === 'all' || needsAttention(row))
      .filter((row) => type === 'all' || row.root === type)
      .filter((row) =>
        [row.fileName ?? '', row.sourceFile].some((name) => name.toLowerCase().includes(query)),
      )
      .sort(
        (a, b) =>
          Number(needsAttention(b)) - Number(needsAttention(a)) ||
          STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
          typeRank(a) - typeRank(b) ||
          (a.segmentIndex ?? Infinity) - (b.segmentIndex ?? Infinity),
      );
  });

  protected chooseFilter(event: Event): void {
    this.filter.set((event.target as SbbTagElement<Filter>).value ?? 'all');
  }

  protected chooseType(event: Event): void {
    this.type.set(((event.target as { value?: TypeFilter | null }).value ?? 'all') as TypeFilter);
  }

  protected readonly countLine = computed(() => {
    const rows = this.importRows();
    const total = rows.reduce((sum, row) => sum + (row.size ?? 0), 0);
    const noun = rows.length === 1 ? 'file' : 'files';
    return `${this.rows().length} of ${rows.length} ${noun}, ${formatSize(total)} in total.`;
  });
}

/** The Journey file types in their order, then other roots, then files without a root. */
function typeRank({ root }: ImportRow): number {
  if (root === undefined) {
    return JOURNEY_FILE_ROOTS.length + 1;
  }
  const index = (JOURNEY_FILE_ROOTS as readonly string[]).indexOf(root);
  return index === -1 ? JOURNEY_FILE_ROOTS.length : index;
}

/**
 * What the row holds beyond its Journey file: why a Skipped source file yields nothing, the status
 * that skipped a Journey file, replacements and lost edits, a rename, dropped content and the SFERA
 * version warning.
 */
function describeNote(row: ImportRow): string {
  const parts = [
    ...(row.skipReason ? [describeSkipReason(row.skipReason)] : []),
    ...(row.skippedStatus === undefined ? [] : [`Skipped with status ${row.skippedStatus}`]),
    ...(row.replacedBy === undefined ? [] : [`Replaced by ${row.replacedBy} of the same upload`]),
    ...(row.replaced === undefined
      ? []
      : [
          `Replaces ${row.replaced.fileName}` +
            (row.replaced.edited ? ', whose edits are lost' : ''),
        ]),
    ...(row.renamedFrom === undefined
      ? []
      : [`Renamed from ${row.renamedFrom}, because another Journey file has that name`]),
    ...(row.dropped ? [`The message dropped ${row.dropped.join(', ')}`] : []),
    ...(hasIncompatibleSferaVersion(row)
      ? [
          `The message states SFERA version ${row.sferaVersion}. Sfera Explorer follows SFERA ${SFERA_VERSION}. ` +
            'A version with another major number is not compatible.',
        ]
      : []),
  ];
  return parts.join('. ');
}

function describeSkipReason(reason: SkipReason): string {
  switch (reason.kind) {
    case 'notWellFormed':
      return 'Not well-formed XML';
    case 'unsupportedRoot':
      return `Unsupported root ${reason.root}`;
    case 'noJourneyFiles':
      return 'Carries no Journey files';
    case 'errorReply':
      return reason.code === undefined
        ? 'The reply reports an error'
        : `The reply reports error ${reason.code}`;
  }
}

/** What lint reports on the file, such as "2 errors, 1 warning". Empty when it reports nothing. */
function describeDiagnostics({ diagnostics }: ImportRow): string {
  if (!diagnostics) {
    return '';
  }
  const errors = diagnostics.errors === 1 ? '1 error' : `${diagnostics.errors} errors`;
  const warnings = diagnostics.warnings === 1 ? '1 warning' : `${diagnostics.warnings} warnings`;
  return [
    ...(diagnostics.errors > 0 ? [errors] : []),
    ...(diagnostics.warnings > 0 ? [warnings] : []),
  ].join(', ');
}

function formatSize(bytes: number | undefined): string {
  if (bytes === undefined) {
    return '';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} kB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
