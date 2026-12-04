import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { SbbHeaderButton } from '@sbb-esta/lyne-angular/header';
import { strToU8, zipSync } from 'fflate';
import {
  EditorModeService,
  FixtureStore,
  LintRunner,
  ProjectionError,
  WorkspaceStore,
  projectFixtureToSfera,
  serializeJourneyProfile,
  serializeSegmentProfile,
  serializeTrainCharacteristics,
  validateExportSnapshot,
} from '../../data-access';
import type { Journey } from '../../domain';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-export',
  templateUrl: './export.html',
  styleUrl: './export.scss',
  imports: [SbbHeaderButton],
})
export class Export {
  readonly #workspaceStore = inject(WorkspaceStore);
  readonly #fixtureStore = inject(FixtureStore, { optional: true });
  readonly #modeService = inject(EditorModeService, { optional: true });
  readonly #lint = inject(LintRunner);

  readonly toast = output<{ severity: 'success' | 'error'; message: string }>();

  protected readonly disabledReason = computed(() => {
    if (this.#modeService?.mode() === 'fixture') {
      if (!this.#fixtureStore) return 'Fixture store unavailable.';
      if (this.#fixtureStore.timeline().length === 0) return 'Add at least one timeline point.';
      return null;
    }
    if (!this.#workspaceStore.hasJourney()) return 'No Journey Profile loaded.';
    if (this.#lint.counts().errors > 0) return 'Fix lint errors before exporting.';
    return null;
  });

  async exportJourney(): Promise<void> {
    if (this.disabledReason() !== null) return;
    try {
      const journey = this.#snapshotJourney();
      await validateExportSnapshot(journey);
      const bundle = buildZip(journey);
      const downloadName = buildArchiveName(journey);
      downloadBlob(bundle.bytes, downloadName, 'application/zip');
      this.toast.emit({
        severity: 'success',
        message: `Exported ${bundle.fileCount} SFERA file(s) as ${downloadName}.`,
      });
    } catch (error) {
      if (error instanceof ProjectionError) {
        this.toast.emit({ severity: 'error', message: `Projection failed: ${error.message}` });
        return;
      }
      this.toast.emit({
        severity: 'error',
        message: error instanceof Error ? error.message : 'Export failed.',
      });
    }
  }

  async copyJourneyProfile(): Promise<void> {
    try {
      const journey = this.#snapshotJourney();
      await validateExportSnapshot(journey);
      const xml = serializeJourneyProfile(journey.journeyProfile);
      await navigator.clipboard.writeText(xml);
      this.toast.emit({ severity: 'success', message: 'Copied JourneyProfile XML to clipboard.' });
    } catch (error) {
      this.toast.emit({
        severity: 'error',
        message: error instanceof Error ? error.message : 'Copy failed.',
      });
    }
  }

  #snapshotJourney(): Journey {
    if (this.#modeService?.mode() === 'fixture' && this.#fixtureStore) {
      const projected = projectFixtureToSfera({
        trainConfig: this.#fixtureStore.trainConfig(),
        timeline: [...this.#fixtureStore.timeline()],
        segments: [...this.#fixtureStore.segments()],
      });
      return {
        journeyProfile: projected.journeyProfile,
        segmentProfiles: [...projected.segmentProfiles],
        trainCharacteristics: [...projected.trainCharacteristics],
      };
    }
    return {
      journeyProfile: this.#workspaceStore.journeyProfile(),
      segmentProfiles: this.#workspaceStore.segmentProfiles().map((sp) => ({ ...sp })),
      trainCharacteristics: this.#workspaceStore.trainCharacteristics().map((tc) => ({ ...tc })),
    };
  }
}

interface ExportBundle {
  readonly bytes: Uint8Array;
  readonly fileCount: number;
}

function buildZip(journey: Journey): ExportBundle {
  const entries: Record<string, Uint8Array> = {};
  const jpName = buildJourneyProfileName(journey);
  entries[jpName] = strToU8(serializeJourneyProfile(journey.journeyProfile));
  for (const sp of journey.segmentProfiles) {
    const name = buildSegmentProfileName(sp.id, sp.majorVersion, sp.minorVersion);
    entries[name] = strToU8(serializeSegmentProfile(sp));
  }
  for (const tc of journey.trainCharacteristics) {
    const name = buildTrainCharacteristicsName(tc.id, tc.majorVersion, tc.minorVersion);
    entries[name] = strToU8(serializeTrainCharacteristics(tc));
  }
  return { bytes: zipSync(entries), fileCount: Object.keys(entries).length };
}

export function buildJourneyProfileName(journey: Journey): string {
  const trainIdentity = describeTrainIdentity(journey) || 'journey';
  const version = journey.journeyProfile.version ?? '0';
  return `JourneyProfile_${slug(trainIdentity)}_${slug(version)}.xml`;
}

export function buildSegmentProfileName(
  id: string | undefined,
  majorVersion: string | undefined,
  minorVersion: string | undefined,
): string {
  return `SegmentProfile_${slug(id ?? 'sp')}_${slug(majorVersion ?? '0')}.${slug(minorVersion ?? '0')}.xml`;
}

export function buildTrainCharacteristicsName(
  id: string | undefined,
  majorVersion: string | undefined,
  minorVersion: string | undefined,
): string {
  return `TrainCharacteristics_${slug(id ?? 'tc')}_${slug(majorVersion ?? '0')}.${slug(minorVersion ?? '0')}.xml`;
}

export function buildArchiveName(journey: Journey): string {
  const identity = describeTrainIdentity(journey) || 'journey';
  const version = journey.journeyProfile.version ?? '0';
  return `${slug(identity)}-${slug(version)}.zip`;
}

function describeTrainIdentity(journey: Journey): string {
  const element = journey.journeyProfile.trainIdentification;
  if (!element) return '';
  for (const attribute of element.attributes) {
    if (attribute.value) return attribute.value;
  }
  for (const child of element.children) {
    if (child.kind === 'element') {
      for (const attribute of child.attributes) {
        if (attribute.value) return attribute.value;
      }
    }
  }
  return '';
}

function slug(value: string): string {
  return (
    value
      .trim()
      .replace(/[^A-Za-z0-9._-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'journey'
  );
}

function downloadBlob(bytes: Uint8Array, filename: string, mime: string): void {
  // Allowed here: `document`, `URL`, `Blob` are permitted outside `domain`.
  const blob = new Blob([bytes as unknown as BlobPart], { type: mime });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(href);
}
