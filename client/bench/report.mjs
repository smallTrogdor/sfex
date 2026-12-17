// Turns tmp/bench/results/*.json into Markdown tables and power-law fits (t = a * x^b).
// Usage: node bench/report.mjs > tmp/bench/report.md

import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const results = resolve(here, '../tmp/bench/results');
const MODES = ['today', 'points', 'all'];
const SCALES = [1, 2, 5, 10];

const load = (prefix, name) => {
  const path = resolve(results, `${prefix}-${name}.json`);
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined;
};
const journeys = MODES.flatMap((mode) =>
  SCALES.map((scale) => ({ mode, scale, name: `${mode}-x${scale}` })),
)
  .map((journey) => ({
    ...journey,
    store: load('store', journey.name),
    page: load('page', journey.name),
  }))
  .filter((journey) => journey.store);

const get = (object, path) => path.split('.').reduce((value, key) => value?.[key], object);
const ms = (value) =>
  value === undefined ? '' : value < 10 ? value.toFixed(1) : Math.round(value).toLocaleString('en');

/** Least squares on log-log: t = a * x^b. */
function fit(points) {
  const usable = points.filter(([x, y]) => x > 0 && y > 0.05);
  if (usable.length < 3) return undefined;
  const xs = usable.map(([x]) => Math.log(x));
  const ys = usable.map(([, y]) => Math.log(y));
  const mx = xs.reduce((s, v) => s + v, 0) / xs.length;
  const my = ys.reduce((s, v) => s + v, 0) / ys.length;
  const b =
    xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) /
    xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  return { a: Math.exp(my - b * mx), b };
}
const solve = (f, target) => f && (target / f.a) ** (1 / f.b);

// A keystroke as the user feels it: the store call plus what change detection reads and renders.
const keystrokeTotal = (j) =>
  j.page && j.page.keystroke.store + j.page.keystroke.changeDetection + j.page.keystroke.layout;

const STEPS = [
  ['Copy all files', 'store.keystroke.copy'],
  ['Index in the store', 'store.keystroke.indexInStore'],
  ['Index again in keepEndOfJourney', 'store.keystroke.keepEndOfJourney'],
  ['Store call total', 'store.keystroke.storeCallTotal'],
  ['Projection for the view', 'store.keystroke.projection'],
  ['segmentBoundaries', 'store.keystroke.segmentBoundaries'],
  ['missingSegmentProfiles', 'store.keystroke.missingSegmentProfiles'],
  ['suggestedPrimaryLocationCode', 'store.keystroke.suggestedPrimaryLocationCode'],
  ['journeyInventory', 'store.keystroke.journeyInventory'],
  ['Serialization (reviewFiles)', 'store.keystroke.reviewFilesWithSerialization'],
  ['Page: store call', 'page.keystroke.store'],
  ['Page: change detection', 'page.keystroke.changeDetection'],
  ['Page: layout', 'page.keystroke.layout'],
  ['Page: keystroke total', keystrokeTotal],
  ['Page: to next frame', 'page.keystroke.toNextFrame'],
  ['Lint (texts ready)', 'store.lintMs'],
  ['Serialize all files', 'store.serializeMs'],
  ['Import: lint reads Source files', 'store.import.stageMs'],
  ['Import: confirm (parse + lint)', 'store.import.confirmMs'],
  ['Import: first projection', 'store.import.firstProjectionMs'],
  ['First render of Journey view', 'page.firstRender.toNextFrameMs'],
  ['Move across SegmentProfiles', 'store.structural.move'],
  ['Add', 'store.structural.add'],
  ['Delete', 'store.structural.delete'],
  ['Review diff of the JourneyProfile', 'store.reviewDiff.diffMs'],
  ['Export', 'store.exportMs'],
];
const value = (journey, path) => (typeof path === 'function' ? path(journey) : get(journey, path));

for (const mode of MODES) {
  const rows = journeys.filter((journey) => journey.mode === mode);
  if (!rows.length) continue;
  console.log(`\n### Mode ${mode}\n`);
  console.log(`| Step (ms) | ${rows.map((j) => `${j.scale}×`).join(' | ')} | exponent in scale |`);
  console.log(`| --- | ${rows.map(() => '---:').join(' | ')} | ---: |`);
  console.log(
    `| JourneyPoints | ${rows.map((j) => j.store.journeyPoints.toLocaleString('en')).join(' | ')} | |`,
  );
  console.log(
    `| SegmentProfiles | ${rows.map((j) => (j.store.files - 2).toLocaleString('en')).join(' | ')} | |`,
  );
  console.log(`| MB of XML | ${rows.map((j) => (j.store.bytes / 1e6).toFixed(1)).join(' | ')} | |`);
  for (const [label, path] of STEPS) {
    const values = rows.map((j) => value(j, path));
    const f = fit(rows.map((j, i) => [j.scale, values[i]]));
    console.log(`| ${label} | ${values.map(ms).join(' | ')} | ${f ? f.b.toFixed(2) : ''} |`);
  }
  console.log(
    `| Heap after import (MB) | ${rows.map((j) => j.store.heapAfterImport.usedMB.toFixed(0)).join(' | ')} | |`,
  );
  console.log(
    `| Heap after more edits (MB) | ${rows.map((j) => j.store.heapAfterMoreEdits.usedMB.toFixed(0)).join(' | ')} | |`,
  );
  console.log(
    `| Lint WASM growth (MB) | ${rows.map((j) => j.store.lintBackingStorageGrowthMB.toFixed(1)).join(' | ')} | |`,
  );
  console.log(
    `| Live documents after edits | ${rows.map((j) => j.store.heapAfterMoreEdits.documents).join(' | ')} | |`,
  );
  console.log(
    `| Lint problems | ${rows.map((j) => j.store.lintProblems.inFiles + j.store.lintProblems.journeyWide).join(' | ')} | |`,
  );
}

console.log('\n### Keystroke thresholds\n');
for (const mode of MODES) {
  const rows = journeys.filter((journey) => journey.mode === mode && journey.page);
  const f = fit(rows.map((j) => [j.store.journeyPoints, keystrokeTotal(j)]));
  if (!f) continue;
  const fs = fit(rows.map((j) => [j.scale, keystrokeTotal(j)]));
  console.log(
    `- ${mode}: keystroke ≈ ${f.a.toExponential(2)} · JourneyPoints^${f.b.toFixed(2)}; 16 ms at ~${Math.round(solve(f, 16)).toLocaleString('en')} JourneyPoints (${solve(fs, 16).toFixed(2)}×), 100 ms at ~${Math.round(solve(f, 100)).toLocaleString('en')} (${solve(fs, 100).toFixed(2)}×)`,
  );
}

const calibration = ['today-x1', 'today-x2', 'today-x5', 'today-x10', 'all-x1', 'all-x5']
  .map((name) => ({ name, keystroke: load('keystroke', name) }))
  .filter((entry) => entry.keystroke);
if (calibration.length) {
  console.log('\n### Production build (Event Timing)\n');
  console.log(
    '| Journey | Service Point rows | Keystroke to paint (ms) | Input handler (ms) | Long tasks after keys (ms) | Import (ms) |',
  );
  console.log('| --- | ---: | ---: | ---: | --- | ---: |');
  for (const { name, keystroke: k } of calibration) {
    console.log(
      `| ${name} | ${k.rows} | ${ms(k.medianInteractionMs)} | ${ms(k.medianInputProcessingMs)} | ${k.longTasksMs.map(Math.round).join(', ')} | ${k.importMs.toLocaleString('en')} |`,
    );
  }
}
