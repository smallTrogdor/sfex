import { Component, computed, input, output } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbTableWrapper } from '@sbb-esta/lyne-angular/table';
import {
  countUploadEffects,
  hasIncompatibleSferaVersion,
  SFERA_VERSION,
  type SkipReason,
  type UploadEffect,
  type UploadPreviewRow,
} from '../../../../domain';
import { injectMessages, type Messages } from '../../../../util';

/**
 * The UploadPreview: one row per file of the staged upload with what it would do to the Journey
 * file set. The user removes SourceFiles from the upload, then confirms or cancels it.
 */
@Component({
  imports: [SbbButton, SbbSecondaryButton, SbbTableWrapper],
  selector: 'app-upload-preview',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sbb-spacing-fixed-4x);
      min-width: min(60rem, 85vw);
    }
    .counts {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sbb-spacing-fixed-2x);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .counts li,
    .effect {
      padding: 0.125rem 0.625rem;
      border-radius: 1rem;
      font-size: 0.875rem;
    }
    .counts li {
      white-space: nowrap;
    }
    .new {
      background: color-mix(in srgb, var(--sbb-color-success) 15%, transparent);
    }
    .replace {
      background: color-mix(in srgb, var(--sbb-color-sky) 18%, transparent);
    }
    .lost {
      background: color-mix(in srgb, var(--sbb-color-error) 15%, transparent);
      font-weight: bold;
    }
    .skipped {
      background: color-mix(in srgb, var(--sbb-color-4) 15%, transparent);
    }
    sbb-table-wrapper {
      max-height: 50vh;
      overflow: auto;
    }
    table {
      width: 100%;
      font-variant-numeric: tabular-nums;
    }
    .name {
      font-family: var(--sbb-typo-font-family-monospace, monospace);
      font-size: 0.875rem;
      word-break: break-all;
    }
    .source {
      display: block;
      color: var(--sbb-color-4);
      font-family: var(--sbb-typo-font-family);
    }
    .size {
      white-space: nowrap;
    }
    .note {
      margin: 0;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: var(--sbb-spacing-fixed-3x);
    }
  `,
  template: `
    <ul class="counts" [attr.aria-label]="m().uploadPreview.counts">
      @for (count of counts(); track count.effect) {
        <li [class]="count.effect">{{ count.label }}</li>
      }
    </ul>

    @if (rows().length === 0) {
      <p class="note">{{ m().uploadPreview.noFileLeft }}</p>
    } @else {
      <sbb-table-wrapper>
        <table class="sbb-table sbb-table-s" [attr.aria-label]="m().uploadPreview.files">
          <thead>
            <tr>
              <th>{{ m().uploadPreview.file }}</th>
              <th>{{ m().uploadPreview.type }}</th>
              <th class="sbb-table-align-end">{{ m().uploadPreview.size }}</th>
              <th>{{ m().uploadPreview.whatHappens }}</th>
              <th>
                <span class="sbb-screen-reader-only">{{ m().uploadPreview.remove }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track $index) {
              <tr>
                <td class="name">
                  {{ row.fileName ?? row.sourceFile }}
                  @if (row.fileName !== undefined && row.fileName !== row.sourceFile) {
                    <span class="source">{{ m().uploadPreview.from(row.sourceFile) }}</span>
                  }
                </td>
                <td>{{ row.root }}</td>
                <td class="size sbb-table-align-end">{{ formatSize(row.size) }}</td>
                <td>
                  <span class="effect" [class]="row.effect">{{ describeEffect(row) }}</span>
                </td>
                <td>
                  <sbb-secondary-button
                    size="s"
                    icon-name="cross-small"
                    [attr.aria-label]="m().uploadPreview.removeFile(row.sourceFile)"
                    (click)="remove.emit(row.sourceIndex)"
                  />
                </td>
              </tr>
            }
          </tbody>
        </table>
      </sbb-table-wrapper>
      <p class="note">{{ m().uploadPreview.note }}</p>
    }

    <div class="actions">
      <sbb-secondary-button size="m" (click)="cancelled.emit()">
        {{ m().common.cancel }}
      </sbb-secondary-button>
      <sbb-button size="m" [disabled]="entering() === 0" (click)="confirm.emit()">
        {{ confirmLabel() }}
      </sbb-button>
    </div>
  `,
})
export class UploadPreview {
  /** The rows in the order of the UploadPreview. */
  readonly rows = input.required<readonly UploadPreviewRow[]>();

  /** The position in the upload of the SourceFile to remove. */
  readonly remove = output<number>();
  readonly confirm = output<void>();
  readonly cancelled = output<void>();

  protected readonly m = injectMessages();
  protected readonly formatSize = formatSize;

  private readonly byEffect = computed(() => countUploadEffects(this.rows()));

  /** How many files would enter the Journey file set. */
  protected readonly entering = computed(() => {
    const { lost, replace, new: added } = this.byEffect();
    return lost + replace + added;
  });

  protected readonly counts = computed(() => {
    const count = this.byEffect();
    const m = this.m().uploadPreview;
    const all: readonly { readonly effect: UploadEffect; readonly label: string }[] = [
      { effect: 'new', label: m.countNew(count.new) },
      { effect: 'replace', label: m.countReplace(count.replace) },
      { effect: 'lost', label: m.countLost(count.lost) },
      { effect: 'skipped', label: m.countSkipped(count.skipped) },
    ];
    return all.filter(({ effect }) => count[effect] > 0);
  });

  protected readonly confirmLabel = computed(() => this.m().uploadPreview.confirm(this.entering()));

  protected describeEffect(row: UploadPreviewRow): string {
    return describeEffect(row, this.m().uploadPreview);
  }
}

/**
 * What the file would do to the Journey file set, and what else the user should know about it: a
 * rename, content that the message dropped, and a SFERA version that is not compatible.
 */
function describeEffect(row: UploadPreviewRow, m: Messages['uploadPreview']): string {
  return [
    whatHappens(row, m),
    ...(row.renamedFrom === undefined ? [] : [m.renamed(`${row.fileName}`, row.renamedFrom)]),
    ...(row.dropped ? [m.dropped(row.dropped.join(', '))] : []),
    ...(hasIncompatibleSferaVersion(row)
      ? [m.incompatibleVersion(`${row.sferaVersion}`, SFERA_VERSION)]
      : []),
  ].join(' ');
}

function whatHappens(row: UploadPreviewRow, m: Messages['uploadPreview']): string {
  if (row.skipReason) {
    return describeSkipReason(row.skipReason, m);
  }
  if (row.skippedStatus !== undefined) {
    return m.skippedStatus(row.skippedStatus);
  }
  if (row.replacedBy !== undefined) {
    return m.skippedReplacedBy(row.replacedBy);
  }
  if (row.replaced?.edited) {
    return m.replacesEdited(row.replaced.fileName);
  }
  return row.replaced ? m.replaces(row.replaced.fileName) : m.isNew;
}

function describeSkipReason(reason: SkipReason, m: Messages['uploadPreview']): string {
  switch (reason.kind) {
    case 'notWellFormed':
      return m.skippedNotWellFormed;
    case 'unsupportedRoot':
      return m.skippedUnsupportedRoot(reason.root);
    case 'noJourneyFiles':
      return m.skippedNoJourneyFiles;
    case 'errorReply':
      return m.skippedErrorReply(reason.code);
  }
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
