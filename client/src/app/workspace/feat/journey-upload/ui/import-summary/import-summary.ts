import { Component, computed, input, signal } from '@angular/core';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbTableWrapper } from '@sbb-esta/lyne-angular/table';
import { SbbTag, SbbTagGroup } from '@sbb-esta/lyne-angular/tag';
import type { SbbTagElement } from '@sbb-esta/lyne-elements/tag.pure.js';
import {
  hasIncompatibleSferaVersion,
  needsAttention,
  PROFILE_ROOTS,
  SFERA_VERSION,
  type SourceFileSummary,
  type SourceFileReason,
  type SourceFileStatus,
  type ProfileRoot,
} from '../../../../domain';

type Filter = 'all' | 'attention' | ProfileRoot;

const STATUS_RANK: Record<SourceFileStatus, number> = { skipped: 0, inJourney: 1, replaced: 2 };
const STATUS_LABEL: Record<SourceFileStatus, string> = {
  skipped: 'Skipped',
  inJourney: 'In Journey',
  replaced: 'Replaced',
};

/**
 * One row per Source file. The rows that need attention come first, and within them the Skipped
 * source files. Then the rows go by status, by type and the SegmentProfiles in journey order.
 */
@Component({
  imports: [SbbFormField, SbbTableWrapper, SbbTag, SbbTagGroup],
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
    .dot.replaced {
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
      <sbb-form-field class="search" size="s">
        <label for="import-search">Search file name</label>
        <input #search id="import-search" type="search" (input)="query.set(search.value)" />
      </sbb-form-field>
    </div>

    <sbb-table-wrapper>
      <table class="sbb-table sbb-table-s">
        <thead>
          <tr>
            <th><span class="sbb-screen-reader-only">Status</span></th>
            <th>Type</th>
            <th>File</th>
            <th class="sbb-table-align-end">Size</th>
            <th>Diagnostics</th>
            <th>Note</th>
          </tr>
        </thead>
        <tbody>
          @for (file of rows(); track $index) {
            <tr [class]="file.status">
              <td>
                <span class="dot" [class]="file.status" aria-hidden="true"></span>
                <span class="sbb-screen-reader-only">{{ statusLabel[file.status] }}</span>
              </td>
              <td>{{ file.root }}</td>
              <td class="file">{{ file.fileName }}</td>
              <td class="sbb-table-align-end">{{ formatSize(file.size) }}</td>
              <td>{{ describeDiagnostics(file) }}</td>
              <td class="note">{{ describeNote(file) }}</td>
            </tr>
          }
        </tbody>
      </table>
    </sbb-table-wrapper>

    <p class="count">{{ countLine() }}</p>
  `,
})
export class ImportSummary {
  /** Every Source file, in upload order. */
  readonly files = input.required<readonly SourceFileSummary[]>();

  protected readonly filter = signal<Filter>('all');
  protected readonly query = signal('');
  protected readonly statusLabel = STATUS_LABEL;
  protected readonly describeNote = describeNote;
  protected readonly describeDiagnostics = describeDiagnostics;
  protected readonly formatSize = formatSize;

  protected readonly chips = computed(() => {
    const files = this.files();
    return [
      { filter: 'all', label: 'All', count: files.length },
      {
        filter: 'attention',
        label: 'Needs attention',
        count: files.filter(needsAttention).length,
      },
      ...PROFILE_ROOTS.map((type) => ({
        filter: type,
        label: type,
        count: files.filter((file) => file.root === type).length,
      })),
    ] as const;
  });

  protected readonly rows = computed(() => {
    const filter = this.filter();
    const query = this.query().trim().toLowerCase();
    return this.files()
      .filter((file) => matchesFilter(file, filter))
      .filter((file) => file.fileName.toLowerCase().includes(query))
      .sort(
        (a, b) =>
          Number(needsAttention(b)) - Number(needsAttention(a)) ||
          STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
          typeRank(a) - typeRank(b) ||
          (a.segmentIndex ?? Infinity) - (b.segmentIndex ?? Infinity),
      );
  });

  protected chooseFilter(event: Event): void {
    this.filter.set(chosenFilter(event));
  }

  protected readonly countLine = computed(() => {
    const files = this.files();
    const total = files.reduce((sum, file) => sum + file.size, 0);
    const noun = files.length === 1 ? 'file' : 'files';
    return `${this.rows().length} of ${files.length} ${noun}, ${formatSize(total)} in total.`;
  });
}

function chosenFilter(event: Event): Filter {
  return (event.target as SbbTagElement<Filter>).value ?? 'all';
}

function matchesFilter(file: SourceFileSummary, filter: Filter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'attention':
      return needsAttention(file);
    default:
      return file.root === filter;
  }
}

/** The profile types in their order, then other roots, then files without a root. */
function typeRank({ root }: SourceFileSummary): number {
  if (root === undefined) {
    return PROFILE_ROOTS.length + 1;
  }
  const index = (PROFILE_ROOTS as readonly string[]).indexOf(root);
  return index === -1 ? PROFILE_ROOTS.length : index;
}

/** Why the file is not in the Journey, then any warning about its SFERA version. */
function describeNote(file: SourceFileSummary): string {
  const reason = file.reason ? describeReason(file.reason) : undefined;
  const warning = hasIncompatibleSferaVersion(file)
    ? `The message states SFERA version ${file.sferaVersion}. Sfera Explorer follows SFERA ${SFERA_VERSION}. ` +
      'A version with another major number is not compatible.'
    : undefined;
  return [reason, warning].filter((part) => part !== undefined).join('. ');
}

function describeReason(reason: SourceFileReason): string {
  switch (reason.kind) {
    case 'notWellFormed':
      return 'Not well-formed XML';
    case 'unsupportedRoot':
      return `Unsupported root ${reason.root}`;
    case 'replaced':
      return `Replaced by ${reason.by}`;
  }
}

/** What lint reports on the file, such as "2 errors, 1 warning". Empty when it reports nothing. */
function describeDiagnostics({ diagnostics }: SourceFileSummary): string {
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

function formatSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} kB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
