// PROTOTYPE, throwaway. The content of the upload dialog: what each file of the waiting upload
// would do to the Journey, before anything changes.
import { Component, computed, input, output } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbTableWrapper } from '@sbb-esta/lyne-angular/table';
import type { ImportRow } from '../../domain';
import { describeEffect, formatSize, type EffectTone } from './explorer-model';

const TONE_RANK: Record<EffectTone, number> = { lost: 0, skipped: 1, replace: 2, new: 3 };

@Component({
  imports: [SbbButton, SbbSecondaryButton, SbbTableWrapper],
  selector: 'app-upload-preview',
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      min-width: min(60rem, 85vw);
    }
    .counts {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .counts li,
    .tone {
      padding: 0.125rem 0.625rem;
      border-radius: 1rem;
      font-size: 0.875rem;
      white-space: nowrap;
    }
    .new {
      background: color-mix(in srgb, var(--sbb-color-green) 15%, transparent);
    }
    .replace {
      background: color-mix(in srgb, var(--sbb-color-sky) 18%, transparent);
    }
    .lost {
      background: color-mix(in srgb, var(--sbb-color-error) 15%, transparent);
      font-weight: bold;
    }
    .skipped {
      background: var(--sbb-color-cloud);
    }
    sbb-table-wrapper {
      max-height: 50vh;
      overflow: auto;
    }
    table {
      width: 100%;
      font-variant-numeric: tabular-nums;
    }
    td.name {
      font-family: monospace;
      font-size: 0.875rem;
      word-break: break-all;
    }
    .source {
      display: block;
      color: var(--sbb-color-4);
      font-family: inherit;
    }
    .note {
      margin: 0;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.75rem;
    }
  `,
  template: `
    <ul class="counts">
      @for (count of counts(); track count.tone) {
        <li [class]="count.tone">{{ count.label }}</li>
      }
    </ul>

    @if (rows().length === 0) {
      <p class="note">No file is left in this upload.</p>
    } @else {
      <sbb-table-wrapper>
        <table class="sbb-table sbb-table-s" aria-label="Files of this upload">
          <thead>
            <tr>
              <th>Journey file</th>
              <th>Type</th>
              <th>Size</th>
              <th>What happens</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (row of sorted(); track $index) {
              @let effect = describeEffect(row);
              <tr>
                <td class="name">
                  {{ row.fileName ?? row.sourceFile }}
                  @if (row.fileName !== undefined && row.fileName !== row.sourceFile) {
                    <span class="source">from {{ row.sourceFile }}</span>
                  }
                </td>
                <td>{{ row.root ?? '' }}</td>
                <td>{{ formatSize(row.size) }}</td>
                <td>
                  <span class="tone" [class]="effect.tone">{{ effect.text }}</span>
                </td>
                <td>
                  <sbb-secondary-button
                    size="s"
                    icon-name="cross-small"
                    [attr.aria-label]="'Remove ' + row.sourceFile + ' from this upload'"
                    (click)="remove.emit(row.sourceFile)"
                  />
                </td>
              </tr>
            }
          </tbody>
        </table>
      </sbb-table-wrapper>
      <p class="note">
        Removing a row removes its Source file from this upload. Skipped files leave no record after
        you confirm.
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
  readonly rows = input.required<readonly ImportRow[]>();
  readonly remove = output<string>();
  readonly confirm = output<void>();
  readonly cancelled = output<void>();

  protected readonly describeEffect = describeEffect;
  protected readonly formatSize = formatSize;

  protected readonly sorted = computed(() =>
    [...this.rows()].sort(
      (a, b) => TONE_RANK[describeEffect(a).tone] - TONE_RANK[describeEffect(b).tone],
    ),
  );

  private readonly byTone = computed(() => {
    const count: Record<EffectTone, number> = { lost: 0, skipped: 0, replace: 0, new: 0 };
    for (const row of this.rows()) {
      count[describeEffect(row).tone] += 1;
    }
    return count;
  });

  protected readonly entering = computed(() => {
    const { lost, replace, new: added } = this.byTone();
    return lost + replace + added;
  });

  protected readonly counts = computed(() => {
    const count = this.byTone();
    const all: readonly { readonly tone: EffectTone; readonly label: string }[] = [
      { tone: 'new', label: `${count.new} new` },
      { tone: 'replace', label: `${count.replace} replace a file` },
      { tone: 'lost', label: `${count.lost} replace a file you edited` },
      { tone: 'skipped', label: `${count.skipped} skipped` },
    ];
    return all.filter(({ tone }) => count[tone] > 0);
  });

  protected readonly confirmLabel = computed(() => {
    const entering = this.entering();
    return `Add ${entering} ${entering === 1 ? 'file' : 'files'} to the Journey`;
  });
}
