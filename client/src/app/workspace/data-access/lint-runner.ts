import { DestroyRef, Injectable, computed, inject } from '@angular/core';
import { RevisionCheck } from './revision-check';
import { lint, type Diagnostic as LintDiagnostic } from 'sfex-lint';
import {
  serializeJourneyProfile,
  serializeSegmentProfile,
  serializeTrainCharacteristics,
} from './sfera-xml';
import { WorkspaceStore } from './workspace-store';
import type { Journey } from '../domain';

/** Validate every document in the exact export snapshot, including unnamed definitions. */
export async function validateExportSnapshot(journey: Journey): Promise<void> {
  const encoder = new TextEncoder();
  const documents = [
    {
      key: 'JourneyProfile.xml',
      content: encoder.encode(serializeJourneyProfile(journey.journeyProfile)),
    },
    ...journey.segmentProfiles.map((sp, index) => ({
      key: `SegmentProfile_${index}.xml`,
      content: encoder.encode(serializeSegmentProfile(sp)),
    })),
    ...journey.trainCharacteristics.map((tc, index) => ({
      key: `TrainCharacteristics_${index}.xml`,
      content: encoder.encode(serializeTrainCharacteristics(tc)),
    })),
  ];
  const errors = (await lint(documents)).filter((item) => item.severity === 'error');
  if (errors.length)
    throw new Error(
      `Export blocked: ${errors.map((item) => `${item.key}: ${item.message}`).join('\n')}`,
    );
}

/** Severity surfaced to the status bar. The lint engine today only returns `error`. */
export type LintSeverity = 'error' | 'warning' | 'info';

/** Where the diagnostic came from in the journey, used by the "jump to" action. */
export interface LintLocation {
  readonly document: 'JP' | 'SP' | 'TC';
  /** Identifier used to find the definition back in the store. */
  readonly identifier: string;
  readonly line?: number;
  readonly path?: string;
}

export interface LintItem {
  readonly severity: LintSeverity;
  readonly message: string;
  readonly ruleId: LintDiagnostic['ruleId'];
  readonly hint?: string;
  readonly location: LintLocation;
}

/**
 * Serialises the current `Journey` through the SFERA adapter and re-runs
 * `sfex-lint` on every change, with a small debounce window. Provided at the
 * workspace shell boundary so every feature sees the same diagnostics.
 *
 * Imports are limited to `sfex-lint`'s public entry and this folder's own
 * adapter — no deep imports.
 */
@Injectable()
export class LintRunner {
  readonly #store = inject(WorkspaceStore);
  readonly #destroyRef = inject(DestroyRef);

  readonly #check = new RevisionCheck(
    this.#store.snapshot,
    async () => {
      const documents = this.#serializeJourney();
      return (await lint(documents.set)).map((item) => toLintItem(item, documents.sources));
    },
    this.#destroyRef,
    this.#store.session,
  );
  readonly diagnostics = this.#check.diagnostics;
  readonly isRunning = this.#check.isRunning;
  readonly lastRunAt = this.#check.lastRunAt;
  readonly state = this.#check.state;

  readonly counts = computed(() => {
    let errors = 0;
    let warnings = 0;
    let infos = 0;
    for (const item of this.diagnostics()) {
      if (item.severity === 'error') errors += 1;
      else if (item.severity === 'warning') warnings += 1;
      else infos += 1;
    }
    return { errors, warnings, infos };
  });

  runNow(): Promise<void> {
    return this.#check.runNow();
  }

  #serializeJourney(): {
    readonly set: { readonly key: string; readonly content: Uint8Array }[];
    readonly sources: ReadonlyMap<string, LintLocation>;
  } {
    const encoder = new TextEncoder();
    const sources = new Map<string, LintLocation>();
    const set: { key: string; content: Uint8Array }[] = [];

    const jpKey = `JP:${this.#store.journeyProfile().version ?? 'current'}`;
    sources.set(jpKey, { document: 'JP', identifier: jpKey });
    set.push({
      key: jpKey,
      content: encoder.encode(serializeJourneyProfile(this.#store.journeyProfile())),
    });

    for (const sp of this.#store.segmentProfiles()) {
      if (!sp.id) continue;
      const key = `SP:${sp.id}`;
      sources.set(key, { document: 'SP', identifier: sp.id });
      set.push({ key, content: encoder.encode(serializeSegmentProfile(sp)) });
    }
    for (const tc of this.#store.trainCharacteristics()) {
      if (!tc.id) continue;
      const key = `TC:${tc.id}`;
      sources.set(key, { document: 'TC', identifier: tc.id });
      set.push({ key, content: encoder.encode(serializeTrainCharacteristics(tc)) });
    }

    return { set, sources };
  }
}

function toLintItem(
  diagnostic: LintDiagnostic,
  sources: ReadonlyMap<string, LintLocation>,
): LintItem {
  const source = sources.get(diagnostic.key) ?? {
    document: 'JP' as const,
    identifier: diagnostic.key,
  };
  const path = 'path' in diagnostic ? diagnostic.path : undefined;
  return {
    severity: diagnostic.severity,
    message: diagnostic.message,
    ruleId: diagnostic.ruleId,
    hint: diagnostic.hint,
    location: { ...source, line: diagnostic.line, path },
  };
}
