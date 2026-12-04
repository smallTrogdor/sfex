import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  output,
  viewChild,
} from '@angular/core';
import { SbbHeaderButton } from '@sbb-esta/lyne-angular/header';
import { unzipSync } from 'fflate';
import {
  EditorModeService,
  FixtureStore,
  SferaXmlParseError,
  WorkspaceStore,
  classifySferaXml,
  parseJourneyProfile,
  parseSegmentProfile,
  parseTrainCharacteristics,
  reverseProjectSferaToFixture,
  summariseWarnings,
  type ReverseProjectionWarning,
} from '../../data-access';
import type { Journey, SegmentProfile, TrainCharacteristics } from '../../domain';

export interface ImportToast {
  readonly severity: 'success' | 'error';
  readonly message: string;
}

/**
 * Import trigger that lives inside the `sbb-header`. Renders a single
 * `sbb-header-button` that opens a hidden native file picker. Results and
 * warnings are emitted as outputs so the shell can display them in the main
 * content area rather than in the header slot.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-import',
  templateUrl: './import.html',
  styleUrl: './import.scss',
  imports: [SbbHeaderButton],
})
export class Import {
  readonly #workspaceStore = inject(WorkspaceStore);
  readonly #fixtureStore = inject(FixtureStore, { optional: true });
  readonly #modeService = inject(EditorModeService, { optional: true });
  protected readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  readonly toast = output<ImportToast>();
  readonly warnings = output<readonly ReverseProjectionWarning[]>();
  readonly completed = output<void>();

  pickFiles(): void {
    this.fileInput().nativeElement.click();
  }

  protected async onFiles(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement | null;
    const files = input?.files ? Array.from(input.files) : [];
    try {
      if (files.length === 0) return;
      await this.import(files);
    } finally {
      if (input) input.value = '';
    }
  }

  async import(files: readonly File[]): Promise<void> {
    try {
      const { xmlDocuments, eventSkipCount } = await collectXmlDocuments(files);
      const journey = assembleJourney(xmlDocuments);
      const importWarnings = this.#applyJourney(journey);
      const parts: string[] = [`Imported ${xmlDocuments.length} SFERA file(s)`];
      if (eventSkipCount > 0) parts.push(`skipped ${eventSkipCount} event payload(s)`);
      this.toast.emit({ severity: 'success', message: `${parts.join('; ')}.` });
      this.warnings.emit(importWarnings);
      this.completed.emit();
    } catch (error) {
      this.toast.emit({
        severity: 'error',
        message: error instanceof Error ? error.message : 'Import failed.',
      });
      this.warnings.emit([]);
    }
  }

  #applyJourney(journey: Journey): readonly ReverseProjectionWarning[] {
    this.#workspaceStore.replaceJourney(journey);
    if (!this.#fixtureStore || !this.#modeService) return [];
    const result = reverseProjectSferaToFixture(journey);
    if (result.outcome === 'advanced-only') {
      this.#modeService.set('advanced');
      return [
        {
          kind: result.reason,
          targetId: result.offendingId,
          message: `Imported in Full SFERA mode: ${result.reason}${
            result.offendingId ? ` (${result.offendingId})` : ''
          }.`,
        },
      ];
    }
    this.#fixtureStore.replaceFixture(result.fixture);
    this.#modeService.set('fixture');
    return summariseWarnings(result.warnings);
  }
}

interface CollectedDocuments {
  readonly xmlDocuments: readonly { readonly name: string; readonly content: string }[];
  readonly eventSkipCount: number;
}

async function collectXmlDocuments(files: readonly File[]): Promise<CollectedDocuments> {
  const xmlDocuments: { name: string; content: string }[] = [];
  let eventSkipCount = 0;
  for (const file of files) {
    if (looksLikeZip(file.name)) {
      const buffer = new Uint8Array(await file.arrayBuffer());
      const entries = unzipSync(buffer);
      for (const [name, bytes] of Object.entries(entries)) {
        if (!name.toLowerCase().endsWith('.xml')) continue;
        const content = new TextDecoder().decode(bytes);
        if (isEventPayload(name, content)) {
          eventSkipCount += 1;
          continue;
        }
        xmlDocuments.push({ name, content });
      }
    } else if (file.name.toLowerCase().endsWith('.xml')) {
      const content = await file.text();
      if (isEventPayload(file.name, content)) {
        eventSkipCount += 1;
        continue;
      }
      xmlDocuments.push({ name: file.name, content });
    } else {
      throw new Error(`Unsupported file "${file.name}". Expected .xml or .zip.`);
    }
  }
  if (xmlDocuments.length === 0) {
    throw new Error('No SFERA XML files were found in the selection.');
  }
  return { xmlDocuments, eventSkipCount };
}

function looksLikeZip(name: string): boolean {
  return name.toLowerCase().endsWith('.zip');
}

function isEventPayload(name: string, content: string): boolean {
  if (/sfera_event/i.test(name)) return true;
  return /<G2B_EventPayload[\s>]/.test(content);
}

interface ClassifiedDocument {
  readonly name: string;
  readonly kind: 'JourneyProfile' | 'SegmentProfile' | 'TrainCharacteristics';
  readonly content: string;
}

function assembleJourney(
  documents: readonly { readonly name: string; readonly content: string }[],
): Journey {
  const classified: ClassifiedDocument[] = documents.map((document) => {
    try {
      return { ...document, kind: classifySferaXml(document.content) };
    } catch (error) {
      const cause = error instanceof SferaXmlParseError ? error.message : String(error);
      throw new Error(`Could not classify "${document.name}": ${cause}`, { cause: error });
    }
  });

  const journeyProfiles = classified.filter((doc) => doc.kind === 'JourneyProfile');
  if (journeyProfiles.length === 0) {
    throw new Error('Import must include exactly one JourneyProfile.');
  }
  if (journeyProfiles.length > 1) {
    throw new Error(
      `Import must include exactly one JourneyProfile (found ${journeyProfiles.length}).`,
    );
  }

  const jp = parseJourneyProfile(journeyProfiles[0].content);

  const segmentProfiles: SegmentProfile[] = [];
  const trainCharacteristics: TrainCharacteristics[] = [];
  const spKeys = new Set<string>();
  const tcKeys = new Set<string>();
  const spDuplicates: string[] = [];
  const tcDuplicates: string[] = [];

  for (const document of classified) {
    if (document.kind === 'SegmentProfile') {
      const parsed = parseSegmentProfile(document.content);
      const key = sferaKey(parsed.id, parsed.majorVersion, parsed.minorVersion);
      if (spKeys.has(key)) spDuplicates.push(key);
      else {
        spKeys.add(key);
        segmentProfiles.push(parsed);
      }
    } else if (document.kind === 'TrainCharacteristics') {
      const parsed = parseTrainCharacteristics(document.content);
      const key = sferaKey(parsed.id, parsed.majorVersion, parsed.minorVersion);
      if (tcKeys.has(key)) tcDuplicates.push(key);
      else {
        tcKeys.add(key);
        trainCharacteristics.push(parsed);
      }
    }
  }

  if (spDuplicates.length > 0 || tcDuplicates.length > 0) {
    const parts: string[] = [];
    if (spDuplicates.length > 0) parts.push(`SegmentProfile: ${spDuplicates.join(', ')}`);
    if (tcDuplicates.length > 0) parts.push(`TrainCharacteristics: ${tcDuplicates.join(', ')}`);
    throw new Error(`Duplicate definitions detected — ${parts.join('; ')}`);
  }

  return {
    journeyProfile: jp,
    segmentProfiles,
    trainCharacteristics,
  };
}

function sferaKey(
  id: string | undefined,
  major: string | undefined,
  minor: string | undefined,
): string {
  return `${id ?? ''}@${major ?? ''}.${minor ?? ''}`;
}
