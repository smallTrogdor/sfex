// PROTOTYPE for #81, throwaway. Variant C: ledger. One dense table of every file, problems on
// top, with filter chips that carry the counts.
import { Component, computed, input, signal } from '@angular/core';
import { formatBytes, type ImportSummary, type SummaryFile } from './prototype-import-summary';

type Filter = 'all' | 'attention' | 'JourneyProfile' | 'SegmentProfile' | 'TrainCharacteristics';

const RANK = { skipped: 0, unused: 1, used: 2 } as const;

@Component({
  selector: 'app-prototype-variant-c',
  styles: `
    :host { display: flex; flex-direction: column; gap: 0.75rem; }
    .bar { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .chip { all: unset; cursor: pointer; padding: 0.25rem 0.75rem; border-radius: 1rem; font-size: 0.875rem; border: 1px solid var(--sbb-color-5); }
    .chip b { font-variant-numeric: tabular-nums; margin-inline-start: 0.375rem; }
    .chip[aria-pressed='true'] { background: var(--sbb-color-1); border-color: var(--sbb-color-1); color: var(--sbb-color-1-inverted); }
    .chip.alert b { color: var(--sbb-color-error); }
    .chip.alert[aria-pressed='true'] b { color: inherit; }
    .search { margin-inline-start: auto; padding: 0.25rem 0.75rem; width: 18rem; font: inherit; font-size: 0.875rem; border: 1px solid var(--sbb-color-5); border-radius: var(--sbb-border-radius-2x); }
    .wrap { max-height: 28rem; overflow-y: auto; border: 1px solid var(--sbb-color-6); border-radius: var(--sbb-border-radius-2x); }
    table { width: 100%; border-collapse: collapse; font-size: 0.8125rem; font-variant-numeric: tabular-nums; }
    th { position: sticky; top: 0; background: var(--sbb-background-color-2); text-align: start; font-weight: 700; padding: 0.375rem 0.75rem; color: var(--sbb-color-4); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; }
    td { padding: 0.25rem 0.75rem; border-top: 1px solid var(--sbb-color-6); white-space: nowrap; }
    td.num, th.num { text-align: end; }
    td.file { font-family: monospace; max-width: 26rem; overflow: hidden; text-overflow: ellipsis; }
    td.reason { color: var(--sbb-color-4); white-space: normal; }
    tr.skipped td { background: color-mix(in srgb, var(--sbb-color-error) 7%, transparent); }
    tr.unused td { background: color-mix(in srgb, var(--sbb-color-warning) 12%, transparent); }
    .dot { display: inline-block; width: 0.5rem; height: 0.5rem; border-radius: 50%; }
    .dot.used { background: var(--sbb-color-success); }
    .dot.unused { background: var(--sbb-color-warning); }
    .dot.skipped { background: var(--sbb-color-error); }
    tfoot td { position: sticky; bottom: 0; background: var(--sbb-background-color-2); font-weight: 700; }
    .missing { margin: 0; font-size: 0.875rem; color: var(--sbb-color-error); }
  `,
  template: `
    @let s = summary();
    <div class="bar" role="group" aria-label="Show files">
      @for (chip of chips(); track chip.key) {
        <button class="chip" [class.alert]="chip.key === 'attention' && chip.count > 0" [attr.aria-pressed]="filter() === chip.key" (click)="filter.set(chip.key)">
          {{ chip.label }}<b>{{ chip.count }}</b>
        </button>
      }
      <input class="search" placeholder="Search file name or SP_ID" (input)="query.set($any($event.target).value)" />
    </div>
    @if (s.missing.length > 0) {
      <p class="missing">{{ s.missing.length }} SegmentProfile{{ s.missing.length === 1 ? ' is' : 's are' }} referenced by the JourneyProfile but not uploaded: {{ s.missing.join(', ') }}</p>
    }
    <div class="wrap">
      <table>
        <thead>
          <tr><th></th><th class="num">#</th><th>Type</th><th>File</th><th>SP_ID</th><th class="num">Length</th><th class="num">Service Pts</th><th class="num">Signals</th><th class="num">Size</th><th>Note</th></tr>
        </thead>
        <tbody>
          @for (file of rows(); track $index) {
            <tr [class]="file.status">
              <td><span class="dot" [class]="file.status" [title]="file.status"></span></td>
              <td class="num">{{ file.order ?? '' }}</td>
              <td>{{ short(file.root) }}</td>
              <td class="file" [title]="file.fileName">{{ file.fileName }}</td>
              <td>{{ file.spId ?? '' }}</td>
              <td class="num">{{ file.lengthM !== undefined ? (file.lengthM / 1000).toFixed(2) + ' km' : '' }}</td>
              <td class="num">{{ file.servicePoints ?? '' }}</td>
              <td class="num">{{ file.signals ?? '' }}</td>
              <td class="num">{{ formatBytes(file.size) }}</td>
              <td class="reason">{{ file.reason ?? '' }}</td>
            </tr>
          }
        </tbody>
        <tfoot>
          <tr><td></td><td></td><td colspan="3">{{ rows().length }} of {{ s.files.length }} files</td><td class="num">{{ s.lengthKm.toFixed(1) }} km</td><td class="num">{{ s.servicePoints }}</td><td class="num">{{ s.signals }}</td><td class="num">{{ formatBytes(s.totalBytes) }}</td><td></td></tr>
        </tfoot>
      </table>
    </div>
  `,
})
export class PrototypeVariantC {
  readonly summary = input.required<ImportSummary>();
  protected readonly filter = signal<Filter>('all');
  protected readonly query = signal('');
  protected readonly formatBytes = formatBytes;

  protected readonly chips = computed(() => {
    const s = this.summary();
    return [
      { key: 'all' as const, label: 'All', count: s.files.length },
      { key: 'attention' as const, label: 'Needs attention', count: s.skipped + s.unused },
      { key: 'JourneyProfile' as const, label: 'JP', count: s.counts.jp },
      { key: 'SegmentProfile' as const, label: 'SP', count: s.counts.sp },
      { key: 'TrainCharacteristics' as const, label: 'TC', count: s.counts.tc },
    ];
  });

  protected readonly rows = computed(() => {
    const filter = this.filter();
    const query = this.query().toLowerCase();
    return this.summary()
      .files.filter((f: SummaryFile) =>
        filter === 'all' ? true : filter === 'attention' ? f.status !== 'used' : f.root === filter,
      )
      .filter((f) => !query || `${f.fileName} ${f.spId ?? ''}`.toLowerCase().includes(query))
      .sort((a: SummaryFile, b: SummaryFile) =>
          RANK[a.status] - RANK[b.status] ||
          (a.root ?? '').localeCompare(b.root ?? '') ||
          (a.order ?? 1e9) - (b.order ?? 1e9),
      );
  });

  protected short(root?: string): string {
    return root === 'JourneyProfile' ? 'JP' : root === 'SegmentProfile' ? 'SP' : root === 'TrainCharacteristics' ? 'TC' : (root ?? '–');
  }
}
