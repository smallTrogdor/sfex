// PROTOTYPE, throw me away.
// Variant B: a compact list and an inspector that is always visible. Search filters the list
// instead of jumping. Every change commits at once, and a refused change shows its message
// without being applied.
import { Component, computed, inject, signal } from '@angular/core';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbTag } from '@sbb-esta/lyne-angular/tag';
import { SbbTitle } from '@sbb-esta/lyne-angular/title';
import type { JourneyRow } from '../../domain';
import {
  matchesSearch,
  PrototypeJourney,
  rowLabel,
  stopSkipPassLabel,
  type RowPatch,
} from './prototype-journey';
import { PrototypeRowForm } from './prototype-row-form';

@Component({
  imports: [PrototypeRowForm, SbbFormField, SbbTag, SbbTitle],
  selector: 'app-variant-b-list',
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(20rem, 2fr) minmax(20rem, 1fr);
      gap: 1.5rem;
      align-items: start;
    }
    .list-pane { display: flex; flex-direction: column; gap: 0.75rem; min-width: 0; }
    .count { font-size: 0.875rem; color: var(--sbb-color-4); margin: 0; }
    ol {
      list-style: none; margin: 0; padding: 0;
      max-height: 72vh; overflow: auto;
      border: 1px solid var(--sbb-border-color-4); background: var(--sbb-background-color-1);
    }
    li button {
      all: unset; box-sizing: border-box; cursor: pointer;
      display: grid; grid-template-columns: 1.25rem 1fr auto 6rem;
      align-items: center; gap: 0.75rem; width: 100%;
      padding: 0.375rem 0.75rem; border-bottom: 1px solid var(--sbb-border-color-5);
    }
    li button:focus-visible { outline: 2px solid var(--sbb-color-primary); outline-offset: -2px; }
    li button[aria-current='true'] { background: var(--sbb-background-color-3); box-shadow: inset 4px 0 var(--sbb-color-primary); }
    .sp { font-weight: 700; }
    .sig { font-size: 0.875rem; color: var(--sbb-color-4); padding-inline-start: 1rem; }
    .dot { width: 0.75rem; height: 0.75rem; border-radius: 50%; background: var(--sbb-color-3); justify-self: center; }
    .sig .dot { width: 0.5rem; height: 0.5rem; border-radius: 0; background: var(--sbb-color-4); }
    .meta { display: flex; gap: 0.5rem; align-items: center; color: var(--sbb-color-4); font-weight: 400; }
    .loc { text-align: end; font-variant-numeric: tabular-nums; }
    .inspector {
      position: sticky; top: 1rem;
      padding: 1.25rem; border: 1px solid var(--sbb-border-color-4); background: var(--sbb-background-color-1);
    }
    .empty { color: var(--sbb-color-4); margin: 0; }
    .saved { font-size: 0.875rem; color: var(--sbb-color-4); margin: 1rem 0 0; min-height: 1.25rem; }
  `,
  template: `
    <section class="list-pane" aria-label="Journey view">
      <sbb-form-field size="s">
        <label>Filter Service Points and Signals</label>
        <input
          #search
          type="search"
          placeholder="Name, abbreviation, location code, TP_ID or Signal name"
          (input)="query.set(search.value)"
          (keydown.enter)="selectFirst()"
        />
      </sbb-form-field>
      <p class="count">
        {{ visible().length }} of {{ journey.rows().length }} rows
        @if (query()) { · Enter selects the first match }
      </p>
      <ol>
        @for (row of visible(); track row.key) {
          <li>
            <button
              type="button"
              [class.sp]="row.kind === 'servicePoint'"
              [class.sig]="row.kind === 'signal'"
              [attr.aria-current]="row.key === journey.selectedKey()"
              (click)="journey.selectedKey.set(row.key)"
            >
              <span class="dot" aria-hidden="true"></span>
              <span>{{ label(row) }}</span>
              <span class="meta">
                @if (row.kind === 'servicePoint') {
                  {{ row.abbreviation }}
                  <sbb-tag size="s" readonly>{{ stopLabel(row.stopSkipPass) }}</sbb-tag>
                } @else {
                  {{ row.functions.join(', ') }}
                }
              </span>
              <span class="loc">{{ row.location.toLocaleString('de-CH') }} m</span>
            </button>
          </li>
        } @empty {
          <li class="empty">No row matches.</li>
        }
      </ol>
    </section>

    <aside class="inspector" aria-label="Edit">
      @if (journey.selected(); as row) {
        <sbb-title level="2" visualLevel="5">
          {{ row.kind === 'servicePoint' ? 'Service Point' : 'Signal' }}: {{ label(row) }}
        </sbb-title>
        <app-prototype-row-form
          [row]="row"
          [error]="error()"
          [sharedWith]="sharedWith()"
          (draftChange)="commit(row, $event)"
        />
        <p class="saved" aria-live="polite">{{ status() }}</p>
      } @else {
        <p class="empty">Select a row to edit it. Changes apply as you type.</p>
      }
    </aside>
  `,
})
export class VariantBList {
  protected readonly journey = inject(PrototypeJourney);

  protected readonly query = signal('');
  protected readonly error = signal<string | undefined>(undefined);
  protected readonly status = signal('');

  protected readonly visible = computed(() =>
    this.journey.rows().filter((row) => matchesSearch(row, this.query())),
  );
  protected readonly sharedWith = computed(() => {
    const row = this.journey.selected();
    return row?.kind === 'servicePoint' ? this.journey.sharingLocation(row).map((other) => other.timingPointId) : [];
  });

  protected readonly label = rowLabel;
  protected readonly stopLabel = stopSkipPassLabel;

  protected selectFirst(): void {
    const first = this.visible()[0];
    if (first) {
      this.journey.selectedKey.set(first.key);
    }
  }

  protected commit(row: JourneyRow, patch: RowPatch): void {
    if (Object.keys(patch).length === 0) {
      return;
    }
    const files = this.journey.filesTouched(row, patch);
    const refusal = this.journey.apply(row.key, patch);
    this.error.set(refusal);
    this.status.set(refusal ? 'Not applied.' : `Applied to ${files.join(', ')}.`);
  }
}
