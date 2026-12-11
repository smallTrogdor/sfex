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

/**
 * The Upload preview: one row per file of the staged upload with what it would do to the Journey.
 * The user removes Source files from the upload, then confirms or cancels it.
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
    <ul class="counts" aria-label="Files of this upload by what happens to them">
      @for (count of counts(); track count.effect) {
        <li [class]="count.effect">{{ count.label }}</li>
      }
    </ul>

    @if (rows().length === 0) {
      <p class="note">No file is left in this upload.</p>
    } @else {
      <sbb-table-wrapper>
        <table class="sbb-table sbb-table-s" aria-label="Files of this upload">
          <thead>
            <tr>
              <th>File</th>
              <th>Type</th>
              <th class="sbb-table-align-end">Size</th>
              <th>What happens</th>
              <th><span class="sbb-screen-reader-only">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track $index) {
              <tr>
                <td class="name">
                  {{ row.fileName ?? row.sourceFile }}
                  @if (row.fileName !== undefined && row.fileName !== row.sourceFile) {
                    <span class="source">from {{ row.sourceFile }}</span>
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
                    [attr.aria-label]="'Remove ' + row.sourceFile + ' from this upload'"
                    (click)="remove.emit(row.sourceIndex)"
                  />
                </td>
              </tr>
            }
          </tbody>
        </table>
      </sbb-table-wrapper>
      <p class="note">
        Removing a row removes its Source file from this upload, with every Journey file it yields.
        Skipped files leave no record after you confirm.
      </p>
    }

    <div class="actions">
      <sbb-secondary-button size="m" (click)="cancelled.emit()">Cancel</sbb-secondary-button>
      <sbb-button size="m" [disabled]="entering() === 0" (click)="confirm.emit()">
        {{ confirmLabel() }}
      </sbb-button>
    </div>
  `,
})
export class UploadPreview {
  /** The rows in the order of the Upload preview. */
  readonly rows = input.required<readonly UploadPreviewRow[]>();

  /** The position in the upload of the Source file to remove. */
  readonly remove = output<number>();
  readonly confirm = output<void>();
  readonly cancelled = output<void>();

  protected readonly describeEffect = describeEffect;
  protected readonly formatSize = formatSize;

  private readonly byEffect = computed(() => countUploadEffects(this.rows()));

  /** How many files would enter the Journey. */
  protected readonly entering = computed(() => {
    const { lost, replace, new: added } = this.byEffect();
    return lost + replace + added;
  });

  protected readonly counts = computed(() => {
    const count = this.byEffect();
    const all: readonly { readonly effect: UploadEffect; readonly label: string }[] = [
      { effect: 'new', label: `${count.new} new` },
      { effect: 'replace', label: `${count.replace} replace a Journey file` },
      { effect: 'lost', label: `${count.lost} replace a Journey file you edited` },
      { effect: 'skipped', label: `${count.skipped} skipped` },
    ];
    return all.filter(({ effect }) => count[effect] > 0);
  });

  protected readonly confirmLabel = computed(() => {
    const entering = this.entering();
    return `Add ${entering} ${entering === 1 ? 'file' : 'files'} to the Journey`;
  });
}

/**
 * What the file would do to the Journey, and what else the user should know about it: a rename,
 * content that the message dropped, and a SFERA version that is not compatible.
 */
function describeEffect(row: UploadPreviewRow): string {
  return [
    whatHappens(row),
    ...(row.renamedFrom === undefined
      ? []
      : [
          `It enters as ${row.fileName}, because another Journey file has the name ${row.renamedFrom}`,
        ]),
    ...(row.dropped ? [`The message dropped ${row.dropped.join(', ')}`] : []),
    ...(hasIncompatibleSferaVersion(row)
      ? [
          `The message states SFERA version ${row.sferaVersion}. Sfera Explorer follows SFERA ${SFERA_VERSION}. ` +
            'A version with another major number is not compatible',
        ]
      : []),
  ]
    .map((sentence) => `${sentence}.`)
    .join(' ');
}

function whatHappens(row: UploadPreviewRow): string {
  if (row.skipReason) {
    return `Skipped. ${describeSkipReason(row.skipReason)}`;
  }
  if (row.skippedStatus !== undefined) {
    return `Skipped. Its status is ${row.skippedStatus}`;
  }
  if (row.replacedBy !== undefined) {
    return `Skipped. ${row.replacedBy} of this upload replaces it`;
  }
  if (row.replaced?.edited) {
    return `Replaces ${row.replaced.fileName}. Your edits to that file are lost`;
  }
  return row.replaced ? `Replaces ${row.replaced.fileName}` : 'New';
}

function describeSkipReason(reason: SkipReason): string {
  switch (reason.kind) {
    case 'notWellFormed':
      return 'It is not well-formed XML';
    case 'unsupportedRoot':
      return `Its root ${reason.root} is not supported`;
    case 'noJourneyFiles':
      return 'It carries no Journey files';
    case 'errorReply':
      return reason.code === undefined
        ? 'The reply reports an error'
        : `The reply reports error ${reason.code}`;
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
