import { DestroyRef, Injectable, computed, inject } from '@angular/core';
import { RevisionCheck } from './revision-check';
import {
  deterministicSegmentProfileId,
  splitTimelineByServicePoint,
  type FixtureJourney,
  type ServicePointEntry,
  type ServicePointGroup,
  type TimelinePoint,
  type TrainConfig,
} from '../domain';
import { FixtureStore } from './fixture-store';

/** Severity surfaced to the shared status bar. */
export type FixtureDiagnosticSeverity = 'error' | 'warning' | 'info';

export interface FixtureDiagnostic {
  readonly severity: FixtureDiagnosticSeverity;
  readonly code: FixtureDiagnosticCode;
  readonly message: string;
  /** Optional id of the offending timeline point or segment index. */
  readonly target?: string;
}

export type FixtureDiagnosticCode =
  | 'LEADING_INTERMEDIATES'
  | 'SERVICE_POINT_MISSING_ABBREVIATION'
  | 'SERVICE_POINT_MISSING_KILOMETRAGE'
  | 'ASR_NO_POINTS_BETWEEN_ENDPOINTS'
  | 'DUPLICATE_SEGMENT_PROFILE_ID';

/**
 * Fixture-level validator. Runs on every `FixtureStore` change with the same
 * debounce window as `LintRunner`, and surfaces diagnostics that cannot
 * survive projection to SFERA (so the SFERA linter cannot catch them). The
 * SFERA linter stays authoritative for XSD-level problems.
 */
@Injectable()
export class FixtureValidator {
  readonly #store = inject(FixtureStore);
  readonly #destroyRef = inject(DestroyRef);
  readonly #check = new RevisionCheck(
    this.#store.snapshot,
    validateFixture,
    this.#destroyRef,
    this.#store.session,
  );
  readonly diagnostics = this.#check.diagnostics;
  readonly lastRunAt = this.#check.lastRunAt;
  readonly state = this.#check.state;
  readonly isRunning = this.#check.isRunning;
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
}

/**
 * Pure validation function. Exposed so the shell and tests can run it without
 * the signal plumbing. Returns diagnostics in a stable order so the status
 * bar does not shuffle between runs.
 */
export function validateFixture(fixture: FixtureJourney): FixtureDiagnostic[] {
  const diagnostics: FixtureDiagnostic[] = [];
  const groups = splitTimelineByServicePoint(fixture.timeline);

  const leading = groups.find((group) => group.servicePoint === null);
  if (leading && leading.intermediates.length > 0) {
    diagnostics.push({
      severity: 'error',
      code: 'LEADING_INTERMEDIATES',
      message:
        'Timeline starts with intermediate points before any service point; add a service point first.',
    });
  }

  const servicePoints = groups
    .filter(
      (group): group is ServicePointGroup & { servicePoint: ServicePointEntry } =>
        group.servicePoint !== null,
    )
    .map((group) => group.servicePoint);

  for (const servicePoint of servicePoints) {
    if ((servicePoint.abbreviation ?? '').trim() === '') {
      diagnostics.push({
        severity: 'error',
        code: 'SERVICE_POINT_MISSING_ABBREVIATION',
        message: `Service point "${servicePoint.id}" needs an abbreviation (used in SP_ID).`,
        target: servicePoint.id,
      });
    }
    if (servicePoint.kilometre.length === 0) {
      diagnostics.push({
        severity: 'warning',
        code: 'SERVICE_POINT_MISSING_KILOMETRAGE',
        message: `Service point "${servicePoint.id}" has no kilometrage; SP_Length cannot be derived.`,
        target: servicePoint.id,
      });
    }
  }

  // Deterministic SP id collisions — repeated abbreviations resolve via the
  // 1-based index, but a missing abbreviation produces the same empty suffix
  // twice. Report proactively so the author fixes it before export.
  const ids = new Map<string, string[]>();
  servicePoints.forEach((servicePoint, index) => {
    const id = deterministicSegmentProfileId(fixture.trainConfig, servicePoint, index + 1);
    const existing = ids.get(id) ?? [];
    existing.push(servicePoint.id);
    ids.set(id, existing);
  });
  for (const [id, servicePointIds] of ids) {
    if (servicePointIds.length <= 1) continue;
    diagnostics.push({
      severity: 'error',
      code: 'DUPLICATE_SEGMENT_PROFILE_ID',
      message: `Two service points produce the same SP_ID "${id}". Give them distinct abbreviations.`,
      target: servicePointIds.join(','),
    });
  }

  fixture.segments.forEach((segment, index) => {
    if (segment.kind !== 'additionalSpeedRestriction') return;
    const start = fixture.timeline.findIndex((point) => point.id === segment.startPointId);
    const end = fixture.timeline.findIndex((point) => point.id === segment.endPointId);
    if (start === -1 || end === -1) return;
    const [from, to] = start <= end ? [start, end] : [end, start];
    if (!hasPointBetween(fixture.timeline, from, to)) {
      diagnostics.push({
        severity: 'warning',
        code: 'ASR_NO_POINTS_BETWEEN_ENDPOINTS',
        message: `ASR #${index + 1} spans no points between its endpoints; SFERA will emit an empty range.`,
        target: String(index),
      });
    }
  });

  // Keep the helper referenced to avoid a dead-code warning when the policy
  // changes. `TrainConfig` and `TimelinePoint` keep the signature discoverable.
  void (null as unknown as TrainConfig);
  void (null as unknown as TimelinePoint);

  return diagnostics;
}

function hasPointBetween(timeline: readonly TimelinePoint[], from: number, to: number): boolean {
  for (let index = from + 1; index < to; index += 1) {
    if (timeline[index].kind !== 'kilometreReference') return true;
  }
  return false;
}
