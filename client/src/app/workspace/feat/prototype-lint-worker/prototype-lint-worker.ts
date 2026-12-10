// PROTOTYPE for #112, throwaway. Question: does the client run lint on the main thread or in a
// Web Worker that it owns, given that it lints after every edit? Open /prototype/lint-worker, pick
// the `resources/` folder, and run both variants. Each run makes one real edit through the store.
import { Component, computed, inject, signal } from '@angular/core';
import { lint, type LintDocument } from 'sfex-lint';
import { WorkspaceStore } from '../../data-access';
import type { LintRequest, LintResponse } from './lint.worker';

type Variant = 'main' | 'worker';

interface Run {
  readonly n: number;
  readonly variant: Variant;
  /** The first lint in this context: the main thread after reload, or a fresh worker. */
  readonly cold: boolean;
  /** Recomputing the JourneyPoints after the previous edit, as the Journey view would. */
  readonly projectMs: number;
  /** `copyDocuments` plus the change, in the store. */
  readonly editMs: number;
  /** `copyDocuments` alone, timed apart from the run, to see how much of the edit it is. */
  readonly cloneMs: number;
  /** `writeSferaFile` on every document, as `currentTexts` does. */
  readonly serializeMs: number;
  /** UTF-8 encoding, as `lintTexts` does. */
  readonly encodeMs: number;
  /** Time in `lint`, on whichever thread ran it. */
  readonly lintMs: number;
  /** Worker only: documents to the worker plus the result back, minus lint. */
  readonly messagingMs?: number;
  /** Worker only: from `postMessage` until the worker handles the documents. */
  readonly toWorkerMs?: number;
  /** Worker only: from the worker posting until the main thread handles the result. */
  readonly backMs?: number;
  /** Main thread busy between the click and the result. */
  readonly mainBusyMs: number;
  /** Longest gap between two animation frames during the run: the freeze the user sees. */
  readonly longestFrameMs: number;
  /** Every long task (over 50 ms) on the main thread during the run, rendering included. */
  readonly longTasks: string;
  /** From the edit to the diagnostics being available. */
  readonly totalMs: number;
  readonly diagnostics: number;
}

const COLUMNS: readonly (keyof Run)[] = [
  'projectMs',
  'editMs',
  'cloneMs',
  'serializeMs',
  'encodeMs',
  'lintMs',
  'messagingMs',
  'toWorkerMs',
  'backMs',
  'mainBusyMs',
  'longestFrameMs',
  'totalMs',
];

@Component({
  selector: 'app-prototype-lint-worker',
  providers: [WorkspaceStore],
  template: `
    <main>
      <p class="banner">PROTOTYPE for #112, throwaway. Not production code.</p>
      <h1>Lint on the main thread or in a Web Worker</h1>

      <section>
        <label>
          Fixture Journey folder (pick <code>resources/</code>):
          <input type="file" webkitdirectory multiple (change)="load($event)" />
        </label>
        <p>{{ status() }}</p>
      </section>

      <section class="actions">
        <button (click)="run('main')" [disabled]="busy() || !ready()">
          Edit + lint on main thread
        </button>
        <button (click)="run('worker')" [disabled]="busy() || !ready()">
          Edit + lint in worker
        </button>
        <button (click)="runBoth(10)" [disabled]="busy() || !ready()">
          10 × each, alternating
        </button>
        <button (click)="restartWorker()" [disabled]="busy()">
          Restart worker (next run is cold)
        </button>
        <button (click)="runs.set([])" [disabled]="busy()">Clear runs</button>
      </section>

      <section>
        <p>This square moves on every animation frame. It stops while the main thread is busy.</p>
        <div class="track"><div class="square" [style.transform]="squareTransform()"></div></div>
      </section>

      <section>
        <h2>Medians of warm runs (ms)</h2>
        <table>
          <thead>
            <tr>
              <th>variant</th>
              <th>runs</th>
              @for (column of columns; track column) {
                <th>{{ column }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of medians(); track row.variant) {
              <tr>
                <td>{{ row.variant }}</td>
                <td>{{ row.count }}</td>
                @for (column of columns; track column) {
                  <td>{{ format(row.values[column]) }}</td>
                }
              </tr>
            }
          </tbody>
        </table>
      </section>

      <section>
        <h2>Every run (ms)</h2>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>variant</th>
              <th>cold</th>
              @for (column of columns; track column) {
                <th>{{ column }}</th>
              }
              <th>diagnostics</th>
              <th>long tasks</th>
            </tr>
          </thead>
          <tbody>
            @for (run of runs(); track run.n) {
              <tr [class.cold]="run.cold">
                <td>{{ run.n }}</td>
                <td>{{ run.variant }}</td>
                <td>{{ run.cold ? 'yes' : '' }}</td>
                @for (column of columns; track column) {
                  <td>{{ format(run[column]) }}</td>
                }
                <td>{{ run.diagnostics }}</td>
                <td>{{ run.longTasks }}</td>
              </tr>
            }
          </tbody>
        </table>
      </section>

      <section>
        <h2>State</h2>
        <pre>{{ stateJson() }}</pre>
      </section>
    </main>
  `,
  styles: `
    main {
      font-family: system-ui, sans-serif;
      padding: 16px 24px;
    }
    .banner {
      background: #ffe08a;
      padding: 6px 10px;
      font-weight: 600;
    }
    .actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin: 12px 0;
    }
    .track {
      position: relative;
      height: 24px;
      width: 400px;
      background: #eee;
    }
    .square {
      width: 24px;
      height: 24px;
      background: #c00;
    }
    table {
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
    }
    th,
    td {
      border: 1px solid #ccc;
      padding: 2px 8px;
      text-align: right;
    }
    tr.cold {
      background: #eef;
    }
    pre {
      background: #f6f6f6;
      padding: 8px;
      max-height: 300px;
      overflow: auto;
    }
  `,
})
export class PrototypeLintWorker {
  private readonly store = inject(WorkspaceStore);
  private worker = this.createWorker();
  private workerCold = true;
  private mainCold = true;
  private nextId = 0;
  private editCount = 0;

  protected readonly columns = COLUMNS;
  protected readonly runs = signal<readonly Run[]>([]);
  protected readonly busy = signal(false);
  protected readonly status = signal('No Journey loaded.');
  protected readonly ready = this.store.journeyLoaded;
  private readonly frame = signal(0);
  protected readonly squareTransform = computed(() => `translateX(${(this.frame() * 4) % 376}px)`);

  protected readonly medians = computed(() =>
    (['main', 'worker'] as const).map((variant) => {
      const warm = this.runs().filter((run) => run.variant === variant && !run.cold);
      const values: Partial<Record<keyof Run, number>> = {};
      for (const column of COLUMNS) {
        const numbers = warm.flatMap((run) =>
          typeof run[column] === 'number' ? [run[column]] : [],
        );
        values[column] = median(numbers);
      }
      return { variant, count: warm.length, values };
    }),
  );

  protected readonly stateJson = computed(() =>
    JSON.stringify(
      {
        documents: this.store.reviewFiles().length,
        changedDocuments: this.store.reviewFiles().filter((file) => file.changed).length,
        journeyPoints: this.store.journeyPoints().length,
        edits: this.editCount,
        workerCold: this.workerCold,
        mainCold: this.mainCold,
        medians: this.medians(),
        lastRun: this.runs().at(-1),
      },
      null,
      2,
    ),
  );

  constructor() {
    const tick = (): void => {
      this.frame.update((value) => value + 1);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    (globalThis as { prototypeRuns?: () => readonly Run[] }).prototypeRuns = () => this.runs();
  }

  protected async load(event: Event): Promise<void> {
    const files = Array.from((event.target as HTMLInputElement).files ?? []).filter((file) =>
      file.name.endsWith('.xml'),
    );
    this.busy.set(true);
    this.status.set(`Uploading ${files.length} files…`);
    const start = performance.now();
    // Upload also runs lint on the Baselines on the main thread, so the main thread is warm after.
    await this.store.upload(files);
    this.mainCold = false;
    const ms = performance.now() - start;
    this.status.set(
      `Loaded ${this.store.reviewFiles().length} documents, ${this.store.journeyPoints().length} JourneyPoints. ` +
        `Upload with its main-thread lint took ${ms.toFixed(0)} ms (the cold main-thread lint is in there).`,
    );
    this.busy.set(false);
  }

  protected restartWorker(): void {
    this.worker.terminate();
    this.worker = this.createWorker();
    this.workerCold = true;
  }

  protected async runBoth(count: number): Promise<void> {
    for (let index = 0; index < count; index++) {
      await this.run('main');
      await this.run('worker');
    }
  }

  protected async run(variant: Variant): Promise<void> {
    this.busy.set(true);
    await nextFrame();
    const frames = watchFrames();
    const cold = variant === 'main' ? this.mainCold : this.workerCold;

    const c0 = performance.now();
    (this.store as unknown as { copyDocuments: () => unknown }).copyDocuments();
    const cloneMs = performance.now() - c0;
    const longTasks: number[] = [];
    const observer = new PerformanceObserver((list) =>
      longTasks.push(...list.getEntries().map((entry) => entry.duration)),
    );
    observer.observe({ type: 'longtask' });
    const p0 = performance.now();
    const key = this.servicePointKey();
    const projectMs = performance.now() - p0;
    const t0 = performance.now();
    this.store.setServicePointName(key, `Prototype ${++this.editCount}`);
    const t1 = performance.now();
    // The private computed that the store serializes with. Reading it is what lintJourney does.
    const texts = (
      this.store as unknown as { currentTexts: () => readonly string[] }
    ).currentTexts();
    const t2 = performance.now();
    const encoder = new TextEncoder();
    const documents: LintDocument[] = texts.map((text, index) => ({
      key: String(index),
      content: encoder.encode(text),
    }));
    const t3 = performance.now();

    let lintMs: number;
    let messagingMs: number | undefined;
    let toWorkerMs: number | undefined;
    let backMs: number | undefined;
    let diagnostics: number;
    let mainBusyMs: number;
    if (variant === 'main') {
      diagnostics = (await lint(documents)).length;
      lintMs = performance.now() - t3;
      mainBusyMs = performance.now() - t0;
      this.mainCold = false;
    } else {
      const response = await this.lintInWorker(documents);
      const t4 = performance.now();
      lintMs = response.lintMs;
      messagingMs = t4 - t3 - response.lintMs;
      toWorkerMs = response.receivedAt - response.postStartedAt;
      backMs = response.handledAt - response.postedAt;
      diagnostics = response.diagnostics;
      // The main thread only posts; t3 to t4 it is free.
      mainBusyMs = t3 - t0 + response.postMs;
      this.workerCold = false;
    }
    const totalMs = performance.now() - t0;
    // Two frames, so the render after the result lands inside the run.
    await nextFrame();
    await nextFrame();
    const longestFrameMs = frames.stop();
    longTasks.push(...observer.takeRecords().map((entry) => entry.duration));
    observer.disconnect();

    this.runs.update((runs) => [
      ...runs,
      {
        n: runs.length + 1,
        variant,
        cold,
        projectMs,
        editMs: t1 - t0,
        cloneMs,
        serializeMs: t2 - t1,
        encodeMs: t3 - t2,
        lintMs,
        messagingMs,
        toWorkerMs,
        backMs,
        mainBusyMs,
        longestFrameMs,
        longTasks: longTasks.map((ms) => ms.toFixed(0)).join(' + '),
        totalMs,
        diagnostics,
      },
    ]);
    this.busy.set(false);
  }

  protected format(value: unknown): string {
    return typeof value === 'number' ? value.toFixed(1) : '';
  }

  /** The edit of each run renames the first Service Point, with a new name each time. */
  private servicePointKey(): string {
    const servicePoint = this.store.journeyPoints().find((point) => point.kind === 'servicePoint');
    if (!servicePoint) {
      throw new Error('The Journey has no Service Point to edit.');
    }
    return servicePoint.key;
  }

  private lintInWorker(
    documents: LintDocument[],
  ): Promise<LintResponse & { readonly postMs: number; postStartedAt: number; handledAt: number }> {
    const id = ++this.nextId;
    return new Promise((resolve) => {
      const worker = this.worker;
      let postMs = 0;
      let postStartedAt = 0;
      const onMessage = ({ data }: MessageEvent<LintResponse>): void => {
        if (data.id === id) {
          const handledAt = performance.timeOrigin + performance.now();
          worker.removeEventListener('message', onMessage);
          resolve({ ...data, postMs, postStartedAt, handledAt });
        }
      };
      worker.addEventListener('message', onMessage);
      const start = performance.now();
      postStartedAt = performance.timeOrigin + start;
      worker.postMessage({ id, documents } satisfies LintRequest, {
        transfer: documents.map((document) => document.content.buffer as ArrayBuffer),
      });
      postMs = performance.now() - start;
    });
  }

  private createWorker(): Worker {
    return new Worker(new URL('./lint.worker', import.meta.url), { type: 'module' });
  }
}

function nextFrame(): Promise<number> {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

/** Records the longest gap between animation frames until `stop`. */
function watchFrames(): { stop: () => number } {
  let last = performance.now();
  let longest = 0;
  let running = true;
  const tick = (now: number): void => {
    longest = Math.max(longest, now - last);
    last = now;
    if (running) {
      requestAnimationFrame(tick);
    }
  };
  requestAnimationFrame(tick);
  return {
    stop: () => {
      running = false;
      return Math.max(longest, performance.now() - last);
    },
  };
}

function median(values: readonly number[]): number | undefined {
  if (values.length === 0) {
    return undefined;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
