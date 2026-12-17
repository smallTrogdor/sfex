// Calibrates the benchmarks in the production build: uploads a synthetic Journey through the
// file picker, selects a Service Point in the middle of the Journey view, and types into its
// name. The Event Timing API of the browser gives the time from each keystroke to the next paint.
// Long tasks show the lint runs that follow.
//
// Usage: npm run build, node bench/generate-journeys.mjs, then
//        node bench/keystroke.mjs [journeys...]   (default today-x1 today-x2 today-x5 today-x10)
// Writes tmp/bench/results/keystroke-<journey>.json.

import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '../dist/sfex-client/browser');
const journeys = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['today-x1', 'today-x2', 'today-x5', 'today-x10'];
const KEYS = 'Bench';
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

if (!existsSync(join(dist, 'index.html'))) {
  throw new Error(`No production build in ${dist}. Run npm run build first.`);
}

const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  const file =
    existsSync(join(dist, path)) && extname(path) ? join(dist, path) : join(dist, 'index.html');
  response.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
  createReadStream(file).pipe(response);
});
await new Promise((done) => server.listen(0, done));
const url = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch();
mkdirSync(resolve(here, '../tmp/bench/results'), { recursive: true });
try {
  for (const name of journeys) {
    const folder = resolve(here, '../tmp/bench/journeys', name);
    const manifest = JSON.parse(readFileSync(join(folder, 'manifest.json'), 'utf8'));
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(url);
    await page.evaluate(() => {
      window.benchEvents = [];
      window.benchLongTasks = [];
      new PerformanceObserver((list) =>
        window.benchEvents.push(...list.getEntries().map((e) => e.toJSON())),
      ).observe({
        type: 'event',
        durationThreshold: 16,
        buffered: true,
      });
      new PerformanceObserver((list) =>
        window.benchLongTasks.push(...list.getEntries().map((e) => e.toJSON())),
      ).observe({
        type: 'longtask',
        buffered: true,
      });
    });

    const importStart = Date.now();
    await page
      .locator('input[type=file]')
      .setInputFiles(manifest.files.map((file) => join(folder, file)));
    const confirm = page.locator('app-upload-preview sbb-button:not([disabled])');
    await confirm.waitFor({ timeout: 600_000 });
    await confirm.click();
    await page.locator('app-upload-preview').waitFor({ state: 'detached', timeout: 600_000 });
    await page.locator('sbb-icon-sidebar-button[aria-label="Journey view"]').click();
    const rows = page.locator('app-journey-row .row.servicePoint button');
    await rows.first().waitFor({ timeout: 600_000 });
    const importMs = Date.now() - importStart;

    const count = await rows.count();
    await rows.nth(Math.floor(count / 2)).click();
    const input = page.locator('#service-point-name');
    await input.waitFor();
    await input.click();
    await input.press('End');
    // Wait for the selection and any lint run to settle before typing.
    await page.waitForTimeout(3000);
    const typingStart = await page.evaluate(() => performance.now());
    // A pause longer than the lint delay after each key, as when someone types slowly: lint runs
    // in between, and each keystroke is measured on its own.
    const pause = manifest.scale >= 5 ? 6000 : 2000;
    for (const key of KEYS) {
      await page.keyboard.type(key);
      await page.waitForTimeout(pause);
    }
    const result = await page.evaluate((start) => {
      const byInteraction = new Map();
      for (const entry of window.benchEvents) {
        if (entry.startTime < start || !entry.interactionId) continue;
        const old = byInteraction.get(entry.interactionId);
        if (!old || entry.duration > old.duration) byInteraction.set(entry.interactionId, entry);
      }
      const inputs = window.benchEvents.filter(
        (entry) => entry.startTime >= start && entry.name === 'input',
      );
      return {
        interactions: [...byInteraction.values()].map((entry) => ({
          name: entry.name,
          durationMs: entry.duration,
          processingMs: entry.processingEnd - entry.processingStart,
        })),
        inputEvents: inputs.map((entry) => ({
          durationMs: entry.duration,
          processingMs: entry.processingEnd - entry.processingStart,
        })),
        longTasksMs: window.benchLongTasks
          .filter((task) => task.startTime >= start)
          .map((task) => task.duration),
        heapMB: performance.memory?.usedJSHeapSize / 1e6,
      };
    }, typingStart);
    const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
    const summary = {
      name,
      importMs,
      rows: count,
      keys: KEYS.length,
      medianInteractionMs: median(result.interactions.map((entry) => entry.durationMs)),
      medianInputProcessingMs: median(result.inputEvents.map((entry) => entry.processingMs)),
      ...result,
    };
    writeFileSync(
      resolve(here, `../tmp/bench/results/keystroke-${name}.json`),
      JSON.stringify(summary, null, 2),
    );
    console.log(
      `${name}: import ${importMs} ms, keystroke median ${summary.medianInteractionMs} ms (input handler ${summary.medianInputProcessingMs} ms), long tasks ${result.longTasksMs.map(Math.round).join(', ')}`,
    );
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
