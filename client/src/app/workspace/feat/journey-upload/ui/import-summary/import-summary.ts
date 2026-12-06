import { Component, computed, input, signal } from '@angular/core';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbTableWrapper } from '@sbb-esta/lyne-angular/table';
import { SbbTag, SbbTagGroup } from '@sbb-esta/lyne-angular/tag';
import type { ImportedFile, ImportedFileReason, ImportedFileStatus } from '../../../../domain';

type Filter = 'all' | 'attention' | 'JourneyProfile' | 'SegmentProfile' | 'TrainCharacteristics';

const STATUS_RANK: Record<ImportedFileStatus, number> = { skipped: 0, unused: 1, used: 2 };
const STATUS_LABEL: Record<ImportedFileStatus, string> = {
  skipped: 'Skipped',
  unused: 'Unused',
  used: 'Used',
};
const TYPES = ['JourneyProfile', 'SegmentProfile', 'TrainCharacteristics'] as const;

/**
 * One row per uploaded file. Skipped files come first, then unused files, then the used ones.
 * Within a status, the rows go by type and the SegmentProfiles in journey order.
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
    .missing {
      margin: 0;
      color: var(--sbb-color-error);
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
    tr.unused td {
      background: color-mix(in srgb, var(--sbb-color-warning) 12%, transparent);
    }
    .dot {
      display: inline-block;
      width: 0.5rem;
      height: 0.5rem;
      border-radius: 50%;
    }
    .dot.used {
      background: var(--sbb-color-success);
    }
    .dot.unused {
      background: var(--sbb-color-warning);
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
      <sbb-tag-group
        size="s"
        accessibilityLabel="Show files"
        (input)="filter.set($any($event.target).value)"
      >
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

    @if (missingSegmentProfiles().length > 0) {
      <p class="missing">{{ missingLine() }}</p>
    }

    <sbb-table-wrapper>
      <table class="sbb-table sbb-table-s">
        <thead>
          <tr>
            <th><span class="sbb-screen-reader-only">Status</span></th>
            <th>Type</th>
            <th>File</th>
            <th class="sbb-table-align-end">Size</th>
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
              <td class="note">{{ file.reason ? describeReason(file.reason) : '' }}</td>
            </tr>
          }
        </tbody>
      </table>
    </sbb-table-wrapper>

    <p class="count">{{ countLine() }}</p>
  `,
})
export class ImportSummary {
  /** Every uploaded file, in upload order. */
  readonly files = input.required<readonly ImportedFile[]>();
  /** The SP_IDs that the JourneyProfile references without an uploaded, readable SegmentProfile. */
  readonly missingSegmentProfiles = input.required<readonly string[]>();

  protected readonly filter = signal<Filter>('all');
  protected readonly query = signal('');
  protected readonly statusLabel = STATUS_LABEL;
  protected readonly describeReason = describeReason;
  protected readonly formatSize = formatSize;

  protected readonly chips = computed(() => {
    const files = this.files();
    return [
      { filter: 'all', label: 'All', count: files.length },
      {
        filter: 'attention',
        label: 'Needs attention',
        count: files.filter((file) => file.status !== 'used').length,
      },
      ...TYPES.map((type) => ({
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
          STATUS_RANK[a.status] - STATUS_RANK[b.status] ||
          typeRank(a) - typeRank(b) ||
          (a.order ?? Infinity) - (b.order ?? Infinity),
      );
  });

  protected readonly missingLine = computed(() => {
    const missing = this.missingSegmentProfiles();
    const subject =
      missing.length === 1
        ? '1 SegmentProfile that is missing or was skipped'
        : `${missing.length} SegmentProfiles that are missing or were skipped`;
    return `The JourneyProfile references ${subject}: ${missing.join(', ')}.`;
  });

  protected readonly countLine = computed(() => {
    const files = this.files();
    const total = files.reduce((sum, file) => sum + file.size, 0);
    const noun = files.length === 1 ? 'file' : 'files';
    return `${this.rows().length} of ${files.length} ${noun}, ${formatSize(total)} in total.`;
  });
}

function matchesFilter(file: ImportedFile, filter: Filter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'attention':
      return file.status !== 'used';
    default:
      return file.root === filter;
  }
}

/** The profile types in their order, then other roots, then files without a root. */
function typeRank({ root }: ImportedFile): number {
  if (root === undefined) {
    return TYPES.length + 1;
  }
  const index = (TYPES as readonly string[]).indexOf(root);
  return index === -1 ? TYPES.length : index;
}

function describeReason(reason: ImportedFileReason): string {
  switch (reason.kind) {
    case 'notWellFormed':
      return 'Not well-formed XML';
    case 'unsupportedRoot':
      return `Unsupported root ${reason.root}`;
    case 'secondJourneyProfile':
      return 'A second JourneyProfile';
    case 'secondTrainCharacteristics':
      return 'A second TrainCharacteristics';
    case 'unreferencedSegmentProfile':
      return 'The JourneyProfile does not reference it';
  }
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
