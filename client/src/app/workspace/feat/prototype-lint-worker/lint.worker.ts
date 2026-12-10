/// <reference lib="webworker" />
// PROTOTYPE for #112, throwaway. The Web Worker variant: the client owns this worker and lint
// stays a plain async library inside it.
import { lint, type LintDocument } from 'sfex-lint';

export interface LintRequest {
  readonly id: number;
  readonly documents: LintDocument[];
}

export interface LintResponse {
  readonly id: number;
  /** Time spent in `lint` inside the worker. */
  readonly lintMs: number;
  readonly diagnostics: number;
  /** `performance.timeOrigin + now()` when the worker posted, to split the two transfers. */
  readonly postedAt: number;
  readonly receivedAt: number;
}

addEventListener('message', async ({ data }: MessageEvent<LintRequest>) => {
  const receivedAt = performance.timeOrigin + performance.now();
  const start = performance.now();
  const diagnostics = await lint(data.documents);
  const lintMs = performance.now() - start;
  postMessage({
    id: data.id,
    lintMs,
    // The prototype sends only the count. The real client would send the diagnostics, which are
    // small next to the documents.
    diagnostics: diagnostics.length,
    postedAt: performance.timeOrigin + performance.now(),
    receivedAt,
  } satisfies LintResponse);
});
