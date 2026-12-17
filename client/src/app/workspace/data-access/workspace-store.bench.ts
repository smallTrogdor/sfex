// Benchmark of the store on the synthetic Journeys of bench/generate-journeys.mjs.
// Run with `npm run bench` from client/. It writes one JSON file per Journey to tmp/bench/results.
// It is not part of `npm test`.
import { TestBed } from '@angular/core/testing';
import { cdp, commands } from 'vitest/browser';
import { diffLines, foldContext } from '../domain';
import { setName, type ServicePointEntry } from './journey-edits';
import { keepEndOfJourney, servicePointOrder } from './journey-end';
import { sortJourneyFiles } from './journey-files';
import { indexJourney } from './journey-projection';
import { lintTexts } from './review';
import { writeSferaFile, type JourneyFile } from './sfera-file';
import { WorkspaceStore } from './workspace-store';

const JOURNEYS = (['today', 'points', 'all'] as const).flatMap((mode) =>
  [1, 2, 5, 10].map((scale) => `${mode}-x${scale}`),
);
/** Fewer runs on the large Journeys, where one edit takes seconds. */
const keystrokes = (scale: number) => (scale <= 2 ? 15 : scale <= 5 ? 5 : 3);
const structuralRuns = (scale: number) => (scale <= 2 ? 5 : 3);
/** Heap is read after the first batch of edits and again after the second. */
const heapEdits = (scale: number) => (scale <= 2 ? [10, 90] : [3, 7]);

interface Manifest {
  readonly mode: string;
  readonly scale: number;
  readonly journeyPoints: number;
  readonly segmentProfiles: number;
  readonly bytes: number;
  readonly files: readonly string[];
}

/** What the store keeps private, read for the step timings only. */
interface StoreInternals {
  readonly documents: () => readonly JourneyFile[];
  readonly lintTimer: ReturnType<typeof setTimeout> | undefined;
}

type Results = Record<string, unknown>;

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function time<T>(run: () => T): [T, number] {
  const start = performance.now();
  const result = run();
  return [result, performance.now() - start];
}

async function timeAsync<T>(run: () => Promise<T>): Promise<[T, number]> {
  const start = performance.now();
  const result = await run();
  return [result, performance.now() - start];
}

/** Collects garbage, then reads the JS heap and the DOM counters of the page. */
async function heap(): Promise<Results> {
  // The Playwright provider gives the session `send`. Its types are not loaded here.
  const session = cdp() as unknown as { send(method: string): Promise<Record<string, number>> };
  await session.send('HeapProfiler.collectGarbage');
  await session.send('HeapProfiler.collectGarbage');
  const usage = await session.send('Runtime.getHeapUsage');
  const dom = await session.send('Memory.getDOMCounters');
  return {
    usedMB: usage['usedSize'] / 1e6,
    totalMB: usage['totalSize'] / 1e6,
    backingStorageMB: (usage['backingStorageSize'] ?? NaN) / 1e6,
    documents: dom['documents'],
    nodes: dom['nodes'],
  };
}

async function readJourney(name: string): Promise<{ manifest: Manifest; files: File[] }> {
  const folder = `tmp/bench/journeys/${name}`;
  const manifest = JSON.parse(await commands.readFile(`${folder}/manifest.json`)) as Manifest;
  const files: File[] = [];
  for (const fileName of manifest.files) {
    files.push(new File([await commands.readFile(`${folder}/${fileName}`)], fileName));
  }
  return { manifest, files };
}

describe('WorkspaceStore benchmark', () => {
  for (const name of JOURNEYS) {
    it(name, { timeout: 1_800_000 }, async () => {
      let journey;
      try {
        journey = await readJourney(name);
      } catch {
        return; // The generator did not write this Journey.
      }
      const { manifest, files } = journey;
      TestBed.configureTestingModule({ providers: [WorkspaceStore] });
      const store = TestBed.inject(WorkspaceStore);
      const internals = store as unknown as StoreInternals;
      const quiet = () => clearTimeout(internals.lintTimer);
      const results: Results = {
        name,
        mode: manifest.mode,
        scale: manifest.scale,
        files: manifest.files.length,
        bytes: manifest.bytes,
      };
      results['heapBefore'] = await heap();

      // Import: lint reads every Source file, then confirm parses them and lints the Journey.
      const [, stage] = await timeAsync(() => store.stageUpload(files));
      const [, confirm] = await timeAsync(() => store.confirmUpload());
      const importedSet = new WeakRef(internals.documents()[0].xml);
      const [points, project] = time(() => store.journeyPoints());
      const texts = files.map((file) => file.name);
      const [, parse] = await timeAsync(async () => {
        for (const file of files) {
          new DOMParser().parseFromString(await file.text(), 'application/xml');
        }
      });
      const [, otherComputeds] = time(() => {
        store.segmentBoundaries();
        store.journeyFiles();
        store.trainCharacteristicsRanges();
        store.missingSegmentProfiles();
        store.journeyInventory();
      });
      const lint = store.lint();
      results['journeyPoints'] = points.length;
      results['lintProblems'] = {
        status: lint.status,
        inFiles: [...(lint.problems?.values() ?? [])].reduce((sum, list) => sum + list.length, 0),
        journeyWide: lint.journeyProblems.length,
        rules: [
          ...new Set([...(lint.problems?.values() ?? [])].flat().map((problem) => problem.ruleId)),
        ],
      };
      results['import'] = {
        stageMs: stage,
        confirmMs: confirm,
        parseOnlyMs: parse,
        firstProjectionMs: project,
        otherComputedsMs: otherComputeds,
        fileCount: texts.length,
      };
      results['heapAfterImport'] = await heap();

      // Lint and serialization on their own.
      const serializeRuns: number[] = [];
      let serialized: { key: string; text: string }[] = [];
      for (let run = 0; run < 3; run++) {
        const [value, ms] = time(() =>
          internals.documents().map((document) => ({
            key: document.fileName,
            text: writeSferaFile(document),
          })),
        );
        serialized = value;
        serializeRuns.push(ms);
      }
      const lintRuns: number[] = [];
      const backingBefore = (await heap())['backingStorageMB'];
      for (let run = 0; run < 3; run++) {
        lintRuns.push((await timeAsync(() => lintTexts(serialized)))[1]);
      }
      results['serializeMs'] = median(serializeRuns);
      results['lintMs'] = median(lintRuns);
      results['lintBackingStorageGrowthMB'] =
        ((await heap())['backingStorageMB'] as number) - (backingBefore as number);

      // One keystroke in the name of a Service Point in the middle of the Journey.
      const servicePoints = points.filter((point) => point.kind === 'servicePoint');
      const target = servicePoints[Math.floor(servicePoints.length / 2)].key;
      const steps: Record<string, number[]> = {
        copy: [],
        indexInStore: [],
        findAndOrder: [],
        edit: [],
        keepEndOfJourney: [],
        storeCallTotal: [],
        projection: [],
      };
      const viewReads: [string, () => unknown][] = [
        ['segmentBoundaries', () => store.segmentBoundaries()],
        ['fileExplorerRows', () => store.journeyFiles()],
        ['trainCharacteristicsRanges', () => store.trainCharacteristicsRanges()],
        ['trainCharacteristics', () => store.trainCharacteristics()],
        ['missingSegmentProfiles', () => store.missingSegmentProfiles()],
        ['journeyInventory', () => store.journeyInventory()],
        ['suggestedCompanyIds', () => store.suggestedCompanyIds()],
        ['suggestedPrimaryLocationCode', () => store.suggestedPrimaryLocationCode()],
        ['reviewFilesWithSerialization', () => store.reviewFiles()],
      ];
      for (const [step] of viewReads) {
        steps[step] = [];
      }
      for (let run = 0; run < keystrokes(manifest.scale); run++) {
        const name = `Bench ${run}`;
        // The steps of applyChange, on copies that are thrown away.
        const current = internals.documents();
        const [copies, copy] = time(() =>
          current.map((document) => ({
            ...document,
            xml: document.xml.cloneNode(true) as Document,
          })),
        );
        const [indexed, index] = time(() => {
          const journeyFiles = sortJourneyFiles(copies);
          return { journeyFiles, entries: indexJourney(journeyFiles) };
        });
        const [found, find] = time(() => ({
          entry: indexed.entries.find((candidate) => candidate.point.key === target),
          before: servicePointOrder(indexed.entries),
        }));
        const [, edit] = time(() => setName(found.entry as ServicePointEntry, name));
        const [, keep] = time(() => keepEndOfJourney(indexed.journeyFiles, found.before));
        steps['copy'].push(copy);
        steps['indexInStore'].push(index);
        steps['findAndOrder'].push(find);
        steps['edit'].push(edit);
        steps['keepEndOfJourney'].push(keep);

        // The real edit, then what the views read.
        steps['storeCallTotal'].push(time(() => store.setServicePointName(target, name))[1]);
        quiet();
        steps['projection'].push(time(() => store.journeyPoints())[1]);
        for (const [step, read] of viewReads) {
          steps[step].push(time(read)[1]);
        }
      }
      results['keystroke'] = Object.fromEntries(
        Object.entries(steps).map(([step, values]) => [step, median(values)]),
      );

      // Structural edits. Each is followed by the projection that the Journey view reads.
      const structural: Record<string, number[]> = { move: [], add: [], delete: [] };
      const outcomes: Record<string, string[]> = { move: [], add: [], delete: [] };
      for (let run = 0; run < structuralRuns(manifest.scale); run++) {
        const list = store.journeyPoints();
        const from = Math.floor(list.length / 3) + run * 7;
        const signal = list.slice(from).find((point) => point.kind === 'signal');
        const fromIndex = list.indexOf(signal!);
        // Far enough to land in another SegmentProfile.
        const toIndex = Math.min(list.length - 1, fromIndex + 60);
        const [refusal, move] = time(() => {
          const result = store.moveJourneyPoint(signal!.key, toIndex);
          store.journeyPoints();
          return result;
        });
        quiet();
        structural['move'].push(move);
        outcomes['move'].push(refusal ? JSON.stringify(refusal) : 'ok');

        const gap = Math.floor(store.journeyPoints().length / 2) + run;
        const [added, add] = time(() => {
          const result = store.addJourneyPoint(
            { kind: 'signal', signalName: `B${run}`, functions: ['block'] },
            gap,
          );
          store.journeyPoints();
          return result;
        });
        quiet();
        structural['add'].push(add);
        outcomes['add'].push(added.ok ? 'ok' : JSON.stringify(added));

        const victim = store
          .journeyPoints()
          .slice(Math.floor(store.journeyPoints().length * 0.6))
          .find((point) => point.kind === 'servicePoint')!;
        const [, remove] = time(() => {
          store.deleteJourneyPoint(victim.key);
          store.journeyPoints();
        });
        quiet();
        structural['delete'].push(remove);
        outcomes['delete'].push(
          store.journeyPoints().some((point) => point.key === victim.key) ? 'kept' : 'ok',
        );
      }
      results['structural'] = Object.fromEntries(
        Object.entries(structural).map(([step, values]) => [step, median(values)]),
      );
      results['structuralOutcomes'] = outcomes;

      // Review diff of the JourneyProfile, the largest file, which the edits above changed.
      const journeyProfile = internals
        .documents()
        .find((document) => document.root === 'JourneyProfile')!.fileName;
      const review = store.reviewTexts(journeyProfile)!;
      const [diff, diffMs] = time(() => diffLines(review.before, review.after));
      const [, foldMs] = time(() => foldContext(diff, 3));
      results['reviewDiff'] = {
        fileKB: review.after.length / 1000,
        lines: diff.length,
        changedLines: diff.filter((line) => line.kind !== 'same').length,
        diffMs,
        foldMs,
      };

      // Export: serialize every file and zip.
      results['exportMs'] = median([0, 1, 2].map(() => time(() => store.exportArchive())[1]));

      // Heap after many edits: the earlier document sets should be collected, so the heap after
      // the second batch should match the heap after the first.
      const firstSet = new WeakRef(internals.documents()[0].xml);
      const [firstBatch, secondBatch] = heapEdits(manifest.scale);
      const editMany = (count: number) => {
        for (let run = 0; run < count; run++) {
          store.setServicePointName(target, `Heap ${run}`);
          quiet();
          store.journeyPoints();
          store.reviewFiles();
        }
      };
      editMany(firstBatch);
      results['heapAfterFirstEdits'] = { edits: firstBatch, ...(await heap()) };
      editMany(secondBatch);
      results['heapAfterMoreEdits'] = { edits: firstBatch + secondBatch, ...(await heap()) };
      results['firstDocumentCollected'] = firstSet.deref() === undefined;
      results['importedDocumentCollected'] = importedSet.deref() === undefined;

      await commands.writeFile(
        `tmp/bench/results/store-${name}.json`,
        JSON.stringify(results, null, 2),
      );
      TestBed.resetTestingModule();
    });
  }
});
