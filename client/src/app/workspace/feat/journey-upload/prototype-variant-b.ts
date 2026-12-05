// PROTOTYPE for #81, throwaway. Variant B: route ribbon. The Journey is drawn as one bar of its
// SegmentProfiles, each as wide as it is long. A missing SegmentProfile is a red gap.
import { Component, computed, input, signal } from '@angular/core';
import {
  formatBytes,
  formatTime,
  type ImportSummary,
  type SummarySegment,
} from './prototype-import-summary';

@Component({
  selector: 'app-prototype-variant-b',
  styles: `
    :host { display: flex; flex-direction: column; gap: 1rem; }
    .head { display: flex; justify-content: space-between; align-items: end; gap: 2rem; }
    .route { margin: 0; font-size: 1.75rem; font-weight: 700; color: var(--sbb-color-1); }
    .route small { font-size: 1rem; font-weight: 400; color: var(--sbb-color-4); }
    .sub { margin: 0.25rem 0 0; color: var(--sbb-color-4); font-size: 0.875rem; }
    .facts { display: flex; gap: 1.5rem; margin: 0; font-size: 0.875rem; text-align: end; }
    .facts dt { color: var(--sbb-color-4); font-size: 0.75rem; }
    .facts dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
    .ribbon { display: flex; height: 2.5rem; border-radius: var(--sbb-border-radius-2x); overflow: hidden; background: var(--sbb-background-color-3); }
    .ribbon button { all: unset; cursor: pointer; min-width: 3px; height: 100%; box-shadow: inset -1px 0 0 var(--sbb-color-white); }
    .ribbon .present { background: var(--sbb-color-cloud); }
    .ribbon .present.stop { background: var(--sbb-color-iron); }
    .ribbon .missing { background: var(--sbb-color-error); min-width: 0.75rem; flex-grow: 0 !important; }
    .ribbon .unreferenced { background: var(--sbb-color-warning); }
    .ribbon button:hover, .ribbon button.selected { box-shadow: inset 0 -6px 0 var(--sbb-color-1); }
    .scale { display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--sbb-color-4); margin-top: 0.25rem; }
    .legend { display: flex; gap: 1.25rem; font-size: 0.75rem; color: var(--sbb-color-4); }
    .legend i { display: inline-block; width: 0.75rem; height: 0.75rem; border-radius: 2px; vertical-align: -0.1rem; margin-inline-end: 0.25rem; }
    .detail { min-height: 1.5rem; font-size: 0.875rem; font-family: monospace; color: var(--sbb-color-3); }
    .cols { display: grid; grid-template-columns: 20rem 1fr; gap: 2rem; }
    h3 { margin: 0 0 0.5rem; font-size: 0.875rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--sbb-color-4); }
    .files { display: grid; grid-template-columns: 1fr auto; gap: 0.25rem 1rem; margin: 0; font-size: 0.875rem; }
    .files dd { margin: 0; text-align: end; font-variant-numeric: tabular-nums; }
    .files .total { border-top: 1px solid var(--sbb-color-6); padding-top: 0.25rem; font-weight: 700; }
    ul { margin: 0; padding: 0; list-style: none; font-size: 0.875rem; max-height: 12rem; overflow-y: auto; }
    li { display: flex; gap: 0.75rem; padding: 0.25rem 0; border-bottom: 1px solid var(--sbb-color-6); }
    li .dot { flex: none; width: 0.5rem; height: 0.5rem; border-radius: 50%; margin-top: 0.4rem; }
    li .dot.error { background: var(--sbb-color-error); }
    li .dot.warn { background: var(--sbb-color-warning); }
    li .name { font-family: monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
    li .reason { color: var(--sbb-color-4); flex: none; }
    .ok { margin: 0; color: var(--sbb-color-success); font-size: 0.875rem; }
  `,
  template: `
    @let s = summary();
    <div class="head">
      <div>
        @if (s.from) {
          <p class="route">{{ s.from }} → {{ s.to }} <small>{{ formatTime(s.departure) }} – {{ formatTime(s.arrival) }}</small></p>
        } @else {
          <p class="route">No JourneyProfile</p>
        }
        @if (s.train; as train) {
          <p class="sub">Train {{ train.number }} · company {{ train.company }} · {{ train.date }} · TC {{ s.trainCharacteristics?.id ?? 'none' }}</p>
        }
      </div>
      <dl class="facts">
        <div><dt>Length</dt><dd>{{ s.lengthKm.toFixed(1) }} km</dd></div>
        <div><dt>SegmentProfiles</dt><dd>{{ s.segments.length - s.unreferenced.length }}</dd></div>
        <div><dt>Service Points</dt><dd>{{ s.servicePoints }}</dd></div>
        <div><dt>Signals</dt><dd>{{ s.signals }}</dd></div>
      </dl>
    </div>
    <div>
      <div class="ribbon" role="list" aria-label="SegmentProfiles in journey order">
        @for (seg of s.segments; track seg.spId) {
          <button
            role="listitem"
            [class]="seg.state"
            [class.stop]="seg.servicePoints > 0"
            [class.selected]="seg === selected()"
            [style.flex-grow]="seg.lengthM || 1"
            [title]="seg.fileName ?? seg.spId"
            (mouseenter)="selected.set(seg)"
            (focus)="selected.set(seg)"
          ></button>
        }
      </div>
      <div class="scale"><span>0 km</span><span>{{ s.lengthKm.toFixed(1) }} km</span></div>
    </div>
    <div class="legend">
      <span><i style="background: var(--sbb-color-iron)"></i>with Service Point</span>
      <span><i style="background: var(--sbb-color-cloud)"></i>without</span>
      <span><i style="background: var(--sbb-color-error)"></i>missing</span>
      <span><i style="background: var(--sbb-color-warning)"></i>not referenced</span>
    </div>
    <div class="detail">
      @if (selected(); as seg) {
        #{{ s.segments.indexOf(seg) + 1 }} · {{ seg.spId }} · {{ seg.fileName ?? 'not uploaded' }} · {{ (seg.lengthM / 1000).toFixed(2) }} km
        @if (seg.from) { · {{ seg.from }}{{ seg.to !== seg.from ? ' → ' + seg.to : '' }} }
        · {{ seg.signals }} signals
      } @else {
        Point at a segment to see its SegmentProfile.
      }
    </div>
    <div class="cols">
      <section>
        <h3>Files</h3>
        <dl class="files">
          <dt>JourneyProfile</dt><dd>{{ s.counts.jp }}</dd>
          <dt>SegmentProfile</dt><dd>{{ s.counts.sp }}</dd>
          <dt>TrainCharacteristics</dt><dd>{{ s.counts.tc }}</dd>
          <dt>Skipped</dt><dd>{{ s.skipped }}</dd>
          <dt class="total">{{ formatBytes(s.totalBytes) }}</dt><dd class="total">{{ s.files.length }}</dd>
        </dl>
      </section>
      <section>
        <h3>Needs attention · {{ attention().length }}</h3>
        @if (attention().length === 0) {
          <p class="ok">Nothing. The Journey uses every file.</p>
        } @else {
          <ul>
            @for (item of attention(); track $index) {
              <li><span class="dot" [class]="item.level"></span><span class="name" [title]="item.name">{{ item.name }}</span><span class="reason">{{ item.reason }}</span></li>
            }
          </ul>
        }
      </section>
    </div>
  `,
})
export class PrototypeVariantB {
  readonly summary = input.required<ImportSummary>();
  protected readonly selected = signal<SummarySegment | undefined>(undefined);
  protected readonly formatBytes = formatBytes;
  protected readonly formatTime = formatTime;

  protected readonly attention = computed(() => {
    const s = this.summary();
    return [
      ...s.files.filter((f) => f.status === 'skipped').map((f) => ({ level: 'error', name: f.fileName, reason: f.reason })),
      ...s.missing.map((spId) => ({ level: 'error', name: spId, reason: 'Missing SegmentProfile' })),
      ...s.files.filter((f) => f.status === 'unused').map((f) => ({ level: 'warn', name: f.fileName, reason: f.reason })),
    ];
  });
}
