// Benchmark of the page on the synthetic Journeys of bench/generate-journeys.mjs: what change
// detection, layout and the next frame cost after a keystroke, with the Journey view shown.
// Run with `npm run bench` from client/. It writes one JSON file per Journey to tmp/bench/results.
// It is not part of `npm test`. Tests build Angular in dev mode, so `detectChanges(false)` skips
// the dev-mode second pass. Calibrate against a production build with bench/keystroke.mjs.
import { TestBed } from '@angular/core/testing';
import { commands, page as browser } from 'vitest/browser';
import { WorkspaceStore } from '../../data-access';
import { WorkspacePage } from './workspace-page';

const JOURNEYS = (['today', 'points', 'all'] as const).flatMap((mode) =>
  [1, 2, 5, 10].map((scale) => `${mode}-x${scale}`),
);

const keystrokes = (scale: number) => (scale <= 2 ? 10 : 3);

interface Manifest {
  readonly scale: number;
  readonly files: readonly string[];
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/** Resolves at the next frame, after Lyne's elements have rendered and the browser has painted. */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
}

describe('WorkspacePage benchmark', () => {
  for (const name of JOURNEYS) {
    it(name, { timeout: 1_800_000 }, async () => {
      const folder = `tmp/bench/journeys/${name}`;
      let manifest: Manifest;
      try {
        manifest = JSON.parse(await commands.readFile(`${folder}/manifest.json`)) as Manifest;
      } catch {
        return; // The generator did not write this Journey.
      }
      const files: File[] = [];
      for (const fileName of manifest.files) {
        files.push(new File([await commands.readFile(`${folder}/${fileName}`)], fileName));
      }

      await browser.viewport(1440, 900);
      await TestBed.configureTestingModule({ imports: [WorkspacePage] }).compileComponents();
      const fixture = TestBed.createComponent(WorkspacePage);
      const page: HTMLElement = fixture.nativeElement;
      await fixture.whenStable();
      page
        .querySelector<HTMLElement>('sbb-icon-sidebar-button[aria-label="Journey view"]')
        ?.click();
      await fixture.whenStable();

      const store = fixture.debugElement.injector.get(WorkspaceStore);
      const quiet = () =>
        clearTimeout((store as unknown as { lintTimer?: ReturnType<typeof setTimeout> }).lintTimer);
      await store.stageUpload(files);
      await store.confirmUpload();

      // The first render of the Journey view.
      const start = performance.now();
      fixture.detectChanges(false);
      const detected = performance.now();
      void page.offsetHeight;
      const laidOut = performance.now();
      await nextFrame();
      const painted = performance.now();
      const firstRender = {
        changeDetectionMs: detected - start,
        layoutMs: laidOut - detected,
        toNextFrameMs: painted - start,
        rows: page.querySelectorAll('app-journey-row').length,
        domElements: page.getElementsByTagName('*').length,
      };

      // Keystrokes in the name of a Service Point in the middle of the Journey.
      const servicePoints = store.journeyPoints().filter((point) => point.kind === 'servicePoint');
      const target = servicePoints[Math.floor(servicePoints.length / 2)].key;
      const steps: Record<string, number[]> = {
        store: [],
        changeDetection: [],
        layout: [],
        toNextFrame: [],
      };
      for (let run = 0; run < keystrokes(manifest.scale); run++) {
        const t0 = performance.now();
        store.setServicePointName(target, `Bench ${run}`);
        quiet();
        const t1 = performance.now();
        fixture.detectChanges(false);
        const t2 = performance.now();
        void page.offsetHeight;
        const t3 = performance.now();
        await nextFrame();
        const t4 = performance.now();
        steps['store'].push(t1 - t0);
        steps['changeDetection'].push(t2 - t1);
        steps['layout'].push(t3 - t2);
        steps['toNextFrame'].push(t4 - t0);
      }

      await commands.writeFile(
        `tmp/bench/results/page-${name}.json`,
        JSON.stringify(
          {
            name,
            journeyPoints: store.journeyPoints().length,
            firstRender,
            keystroke: Object.fromEntries(
              Object.entries(steps).map(([step, values]) => [step, median(values)]),
            ),
          },
          null,
          2,
        ),
      );
      fixture.destroy();
      TestBed.resetTestingModule();
    });
  }
});
