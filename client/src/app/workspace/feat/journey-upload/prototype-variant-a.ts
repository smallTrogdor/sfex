// PROTOTYPE for #81, throwaway. Variant A: report. Numbers first, then only the files that need
// attention. The full SegmentProfile list stays folded.
import { Component, computed, input, signal } from '@angular/core';
import { formatBytes, formatTime, type ImportSummary } from './prototype-import-summary';

@Component({
  selector: 'app-prototype-variant-a',
  styles: `
    :host { display: flex; flex-direction: column; gap: 1.25rem; }
    .train { display: flex; align-items: baseline; gap: 1rem; flex-wrap: wrap; margin: 0; }
    .train strong { font-size: 1.5rem; color: var(--sbb-color-1); }
    .train span { color: var(--sbb-color-4); font-size: 0.875rem; }
    .tiles { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.75rem; margin: 0; }
    .tile { padding: 0.75rem 1rem; border-radius: var(--sbb-border-radius-4x); background: var(--sbb-background-color-2); }
    .tile dt { font-size: 0.75rem; color: var(--sbb-color-4); text-transform: uppercase; letter-spacing: 0.04em; }
    .tile dd { margin: 0.25rem 0 0; font-size: 1.5rem; font-weight: 700; color: var(--sbb-color-1); font-variant-numeric: tabular-nums; }
    .tile dd small { font-size: 0.875rem; font-weight: 400; color: var(--sbb-color-4); }
    .tile.warn { background: color-mix(in srgb, var(--sbb-color-warning) 18%, transparent); }
    .tile.error { background: color-mix(in srgb, var(--sbb-color-error) 12%, transparent); }
    .composition { display: grid; grid-template-columns: auto 1fr auto; gap: 0.25rem 1.5rem; margin: 0; font-size: 0.875rem; }
    .composition dt { font-weight: 700; }
    .composition dd { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sbb-color-3); }
    .composition .meta { color: var(--sbb-color-4); text-align: end; }
    h3 { margin: 0 0 0.5rem; font-size: 1rem; }
    .attention { margin: 0; padding: 0; list-style: none; border: 1px solid var(--sbb-color-6); border-radius: var(--sbb-border-radius-4x); }
    .attention li { display: grid; grid-template-columns: 6rem minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; padding: 0.5rem 1rem; font-size: 0.875rem; }
    .attention li + li { border-top: 1px solid var(--sbb-color-6); }
    .badge { font-size: 0.75rem; font-weight: 700; border-radius: 1rem; padding: 0.125rem 0.5rem; justify-self: start; }
    .badge.skipped, .badge.missing { background: color-mix(in srgb, var(--sbb-color-error) 15%, transparent); color: var(--sbb-color-error); }
    .badge.unused { background: color-mix(in srgb, var(--sbb-color-warning) 25%, transparent); color: var(--sbb-color-2); }
    .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: monospace; }
    .reason { color: var(--sbb-color-4); }
    .ok { color: var(--sbb-color-success); font-size: 0.875rem; margin: 0; }
    details summary { cursor: pointer; font-weight: 700; font-size: 0.875rem; }
    .filter { margin: 0.75rem 0; padding: 0.375rem 0.75rem; width: 20rem; font: inherit; font-size: 0.875rem; border: 1px solid var(--sbb-color-5); border-radius: var(--sbb-border-radius-2x); }
    .grid { columns: 4 18rem; column-gap: 1.5rem; margin: 0; padding: 0; list-style: none; font-family: monospace; font-size: 0.75rem; max-height: 24rem; overflow-y: auto; }
    .grid li { display: flex; gap: 0.5rem; padding-block: 0.125rem; break-inside: avoid; }
    .grid .n { color: var(--sbb-color-5); min-width: 2.5rem; text-align: end; }
    .grid .file { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  `,
  template: `
    @let s = summary();
    @if (s.train; as train) {
      <p class="train">
        <strong>Train {{ train.number }}</strong>
        <span>Company {{ train.company }} · {{ train.date }} · JP version {{ train.version }}</span>
        @if (s.from) {
          <span>{{ s.from }} {{ formatTime(s.departure) }} → {{ s.to }} {{ formatTime(s.arrival) }}</span>
        }
      </p>
    }
    <dl class="tiles">
      <div class="tile"><dt>Files</dt><dd>{{ s.files.length }} <small>{{ formatBytes(s.totalBytes) }}</small></dd></div>
      <div class="tile"><dt>Used</dt><dd>{{ s.used }}</dd></div>
      <div class="tile" [class.warn]="s.unused > 0"><dt>Unused</dt><dd>{{ s.unused }}</dd></div>
      <div class="tile" [class.error]="s.skipped + s.missing.length > 0"><dt>Skipped · missing</dt><dd>{{ s.skipped }} · {{ s.missing.length }}</dd></div>
      <div class="tile"><dt>Route</dt><dd>{{ s.lengthKm.toFixed(1) }} <small>km</small></dd></div>
      <div class="tile"><dt>Points</dt><dd>{{ s.servicePoints }} <small>Service Points · {{ s.signals }} signals</small></dd></div>
    </dl>
    <dl class="composition">
      <dt>JourneyProfile</dt><dd>{{ s.train?.fileName ?? 'None' }}</dd><dd class="meta">{{ s.counts.jp }} uploaded</dd>
      <dt>TrainCharacteristics</dt><dd>{{ s.trainCharacteristics?.fileName ?? 'None' }}</dd><dd class="meta">{{ s.counts.tc }} uploaded</dd>
      <dt>SegmentProfiles</dt><dd>{{ s.counts.sp }} files</dd><dd class="meta">{{ s.segments.length - s.unreferenced.length }} referenced by the JourneyProfile</dd>
    </dl>
    <section>
      <h3>Needs attention</h3>
      @if (attention().length === 0) {
        <p class="ok">Every file is part of the Journey, and every SegmentProfile it references is there.</p>
      } @else {
        <ul class="attention">
          @for (item of attention(); track $index) {
            <li><span class="badge" [class]="item.kind">{{ item.kind }}</span><span class="name" [title]="item.name">{{ item.name }}</span><span class="reason">{{ item.reason }}</span></li>
          }
        </ul>
      }
    </section>
    <details>
      <summary>All {{ s.counts.sp }} SegmentProfiles in journey order</summary>
      <input class="filter" placeholder="Filter by file name or SP_ID" (input)="filter.set($any($event.target).value)" />
      <ol class="grid">
        @for (seg of segments(); track seg.spId) {
          <li><span class="n">{{ seg.order }}</span><span class="file" [title]="seg.fileName ?? seg.spId">{{ seg.fileName ?? seg.spId + ' (missing)' }}</span></li>
        }
      </ol>
    </details>
  `,
})
export class PrototypeVariantA {
  readonly summary = input.required<ImportSummary>();
  protected readonly filter = signal('');
  protected readonly formatBytes = formatBytes;
  protected readonly formatTime = formatTime;

  protected readonly attention = computed(() => {
    const s = this.summary();
    return [
      ...s.files.filter((f) => f.status === 'skipped').map((f) => ({ kind: 'skipped', name: f.fileName, reason: f.reason })),
      ...s.missing.map((spId) => ({ kind: 'missing', name: spId, reason: 'Referenced by the JourneyProfile, not uploaded' })),
      ...s.files.filter((f) => f.status === 'unused').map((f) => ({ kind: 'unused', name: f.fileName, reason: f.reason })),
    ];
  });

  protected readonly segments = computed(() => {
    const query = this.filter().toLowerCase();
    return this.summary()
      .segments.map((seg, index) => ({ ...seg, order: seg.state === 'unreferenced' ? '–' : index + 1 }))
      .filter((seg) => !query || `${seg.fileName} ${seg.spId}`.toLowerCase().includes(query));
  });
}
