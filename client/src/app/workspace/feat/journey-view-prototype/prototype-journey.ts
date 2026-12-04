// PROTOTYPE, throw me away. Edits are an in-memory stub over the projected rows, not XML
// edits. The XML edits were validated by the prototype on branch prototype/xml-projection.
import { computed, inject, Injectable, signal } from '@angular/core';
import { WorkspaceStore } from '../../data-access';
import {
  compareJourneyOrder,
  type JourneyRow,
  type ServicePointRow,
  type SignalRow,
} from '../../domain';
import { sampleJourneyFiles } from './prototype-sample-journey';

export type ServicePointPatch = Partial<
  Pick<
    ServicePointRow,
    'name' | 'abbreviation' | 'countryCode' | 'primaryLocationCode' | 'stopSkipPass' | 'location'
  >
>;
export type SignalPatch = Partial<Pick<SignalRow, 'signalName' | 'functions' | 'location'>>;
export type RowPatch = ServicePointPatch | SignalPatch;

/** Fields that live on the TAF_TAP_Location, so every Service Point sharing it changes too. */
const LOCATION_FIELDS = ['name', 'abbreviation', 'countryCode', 'primaryLocationCode'] as const;

export const STOP_SKIP_PASS = [
  { value: 'Stopping_Point', label: 'Stop' },
  { value: 'Skipped_Stopping_Point', label: 'Skip' },
  { value: 'Passing_Point', label: 'Pass' },
] as const;

/** From the SFERA XSD `SignalFunction` enumeration. */
export const SIGNAL_FUNCTIONS = [
  'entry', 'exit', 'intermediate', 'advance', 'block', 'protection', 'trainProtection',
  'groupMain', 'groupIntermediate', 'groupMainAndIntermediate', 'standAloneIndicator',
  'trainDestinationOnlySignal', 'intermediateExitSignal', 'entryAndExit', 'entryAndBlock',
  'further', 'lxProtectionSignal', 'distantOrRepeater', 'laneChange',
] as const;

export function stopSkipPassLabel(value: string | undefined): string {
  return STOP_SKIP_PASS.find((option) => option.value === value)?.label ?? value ?? '';
}

export interface EditLogEntry {
  readonly key: string;
  readonly patch: RowPatch;
  readonly alsoChanged: readonly string[];
}

@Injectable()
export class PrototypeJourney {
  private readonly store = inject(WorkspaceStore);
  private readonly patches = signal<ReadonlyMap<string, RowPatch>>(new Map());
  private readonly log = signal<readonly EditLogEntry[]>([]);

  readonly selectedKey = signal<string | undefined>(undefined);
  readonly editLog = this.log.asReadonly();
  readonly journeyLoaded = this.store.journeyLoaded;

  readonly rows = computed<readonly JourneyRow[]>(() => {
    const patches = this.patches();
    return this.store
      .rows()
      .map((row) => ({ ...row, ...patches.get(row.key) }) as JourneyRow)
      .sort(compareJourneyOrder);
  });

  readonly selected = computed(() => this.rows().find((row) => row.key === this.selectedKey()));

  loadSample(): Promise<void> {
    this.patches.set(new Map());
    this.log.set([]);
    this.selectedKey.set(undefined);
    return this.store.upload(
      sampleJourneyFiles().map((file) => new File([file.text], file.name, { type: 'text/xml' })),
    );
  }

  /** Service Points that share the TAF_TAP_Location of the given one, itself excluded. */
  sharingLocation(row: ServicePointRow): readonly ServicePointRow[] {
    return this.servicePoints().filter(
      (other) =>
        other.key !== row.key &&
        other.countryCode === row.countryCode &&
        other.primaryLocationCode === row.primaryLocationCode,
    );
  }

  /** The files an edit of this row would change, as the real editor would report them. */
  filesTouched(row: JourneyRow, patch: RowPatch): readonly string[] {
    const files = new Set<string>();
    const segmentFile = (id: string) => `SFERA_${id}.xml`;
    if (Object.keys(patch).length === 0) {
      return [];
    }
    files.add(segmentFile(row.segmentProfileId));
    if (row.kind === 'servicePoint' && 'stopSkipPass' in patch) {
      files.add('SFERA_JP_PROTO.xml');
    }
    if (row.kind === 'servicePoint' && LOCATION_FIELDS.some((field) => field in patch)) {
      this.sharingLocation(row).forEach((other) => files.add(segmentFile(other.segmentProfileId)));
    }
    return [...files];
  }

  /** Applies the patch, or returns the message that refuses it. */
  apply(key: string, patch: RowPatch): string | undefined {
    const row = this.rows().find((candidate) => candidate.key === key);
    if (!row) {
      return 'The row no longer exists.';
    }
    if (row.kind === 'servicePoint') {
      const refusal = this.refuseLocationCode(row, patch as ServicePointPatch);
      if (refusal) {
        return refusal;
      }
    }
    const next = new Map(this.patches());
    next.set(key, { ...next.get(key), ...patch });
    const alsoChanged: string[] = [];
    if (row.kind === 'servicePoint') {
      const locationPatch = Object.fromEntries(
        Object.entries(patch).filter(([field]) => (LOCATION_FIELDS as readonly string[]).includes(field)),
      );
      if (Object.keys(locationPatch).length > 0) {
        this.sharingLocation(row).forEach((other) => {
          next.set(other.key, { ...next.get(other.key), ...locationPatch });
          alsoChanged.push(other.key);
        });
      }
    }
    this.patches.set(next);
    this.log.update((entries) => [...entries, { key, patch, alsoChanged }]);
    return undefined;
  }

  private refuseLocationCode(row: ServicePointRow, patch: ServicePointPatch): string | undefined {
    const countryCode = patch.countryCode ?? row.countryCode;
    const code = patch.primaryLocationCode ?? row.primaryLocationCode;
    if (code === row.primaryLocationCode && countryCode === row.countryCode) {
      return undefined;
    }
    const owner = this.servicePoints().find(
      (other) => other.countryCode === countryCode && other.primaryLocationCode === code,
    );
    return owner
      ? `${countryCode} ${code} is already the location code of ${owner.name ?? owner.timingPointId}.`
      : undefined;
  }

  private servicePoints(): ServicePointRow[] {
    return this.rows().filter((row): row is ServicePointRow => row.kind === 'servicePoint');
  }
}

/** Search over every identifier a user may know: name, abbreviation, location code, TP_ID, Signal name. */
export function matchesSearch(row: JourneyRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  const haystack =
    row.kind === 'servicePoint'
      ? [row.name, row.abbreviation, row.primaryLocationCode, row.timingPointId]
      : [row.signalName];
  return haystack.some((value) => value?.toLowerCase().includes(needle));
}

export function rowLabel(row: JourneyRow): string {
  return row.kind === 'servicePoint'
    ? (row.name ?? row.timingPointId)
    : row.signalName || '(no Signal name)';
}
