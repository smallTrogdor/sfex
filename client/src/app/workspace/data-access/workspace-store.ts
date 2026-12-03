// PROTOTYPE (prototype/xml-projection): the one owner of the imported documents.

import { computed, Injectable, signal } from '@angular/core';
import { placeDrop, type ServicePointChanges } from '../domain';
import {
  addServicePoint,
  addSignal,
  moveRow,
  updateServicePoint,
  updateSignalFunctions,
  type EditResult,
} from './journey-edits';
import { projectJourney } from './journey-projection';
import { diffLines, type FileChange } from './line-diff';
import {
  cloneDocuments,
  parseSferaFile,
  serializeSferaDocument,
  type SferaDocument,
} from './sfera-documents';

/** What the user drags into the Journey view. */
export type JourneyDropItem =
  | { readonly type: 'row'; readonly key: string }
  | { readonly type: 'newServicePoint' }
  | { readonly type: 'newSignal' };

const SAMPLE_FILES = [
  'SFERA_JP_PROTO.xml',
  'SFERA_SP_PROTO_1.xml',
  'SFERA_SP_PROTO_2.xml',
  'SFERA_SP_PROTO_3.xml',
  'SFERA_TC_PROTO.xml',
];

@Injectable()
export class WorkspaceStore {
  private readonly documentsState = signal<readonly SferaDocument[]>([]);
  private readonly importNotices = signal<readonly string[]>([]);
  private readonly lastChangesState = signal<readonly FileChange[]>([]);
  private readonly messageState = signal<string | undefined>(undefined);

  readonly documents = this.documentsState.asReadonly();
  readonly projection = computed(() => projectJourney(this.documentsState()));
  readonly notices = computed(() => [...this.importNotices(), ...this.projection().notices]);
  /** The XML lines that the last edit changed, per file. */
  readonly lastChanges = this.lastChangesState.asReadonly();
  /** Why the last edit was refused, if it was. */
  readonly message = this.messageState.asReadonly();

  async importFiles(files: readonly File[]): Promise<void> {
    this.load(
      await Promise.all(files.map(async (file) => ({ name: file.name, text: await file.text() }))),
    );
  }

  async loadSamples(): Promise<void> {
    this.load(
      await Promise.all(
        SAMPLE_FILES.map(async (name) => ({
          name,
          text: await (await fetch(`prototype-samples/${name}`)).text(),
        })),
      ),
    );
  }

  exportFiles(): void {
    for (const document of this.documentsState()) {
      const url = URL.createObjectURL(
        new Blob([serializeSferaDocument(document)], { type: 'application/xml' }),
      );
      const link = Object.assign(window.document.createElement('a'), {
        href: url,
        download: document.fileName,
      });
      link.click();
      URL.revokeObjectURL(url);
    }
  }

  /** Places a row, or a new Service Point or Signal, between two rows of the Journey view. */
  dropInJourney(item: JourneyDropItem, aboveKey?: string, belowKey?: string): void {
    const { rows, segments } = this.projection();
    const above = rows.find((row) => row.key === aboveKey);
    const below = rows.find((row) => row.key === belowKey);
    const lengths = new Map(segments.map((segment) => [segment.segmentIndex, segment.length]));
    const target = placeDrop(above, below, lengths);
    if (!target) {
      this.messageState.set('Load a JourneyProfile and its SegmentProfiles first.');
      return;
    }
    switch (item.type) {
      case 'newServicePoint':
        this.edit((documents) => addServicePoint(documents, target, secureRandom));
        return;
      case 'newSignal':
        this.edit((documents) => addSignal(documents, target, secureRandom));
        return;
      case 'row': {
        const row = rows.find((candidate) => candidate.key === item.key);
        if (row) {
          this.edit((documents) => moveRow(documents, row, target));
        }
      }
    }
  }

  /** Moves a row to another SegmentProfile of the Segment view. Its location stays the same. */
  assignToSegment(rowKey: string, segmentIndex: number): void {
    const row = this.projection().rows.find((candidate) => candidate.key === rowKey);
    if (row && row.segmentIndex !== segmentIndex) {
      this.edit((documents) => moveRow(documents, row, { segmentIndex, location: row.location }));
    }
  }

  updateServicePoint(rowKey: string, changes: ServicePointChanges): void {
    const row = this.projection().rows.find((candidate) => candidate.key === rowKey);
    if (row?.kind === 'servicePoint') {
      this.edit((documents) => updateServicePoint(documents, row, changes));
    }
  }

  updateSignalFunctions(rowKey: string, functions: readonly string[]): void {
    const row = this.projection().rows.find((candidate) => candidate.key === rowKey);
    if (row?.kind === 'signal') {
      this.edit((documents) => updateSignalFunctions(documents, row, functions));
    }
  }

  private load(files: readonly { name: string; text: string }[]): void {
    const documents: SferaDocument[] = [];
    const notices: string[] = [];
    for (const file of files) {
      const result = parseSferaFile(file.name, file.text);
      if (result.ok) {
        documents.push(result.document);
      } else {
        notices.push(result.notice);
      }
    }
    this.documentsState.set(documents);
    this.importNotices.set(notices);
    this.lastChangesState.set([]);
    this.messageState.set(undefined);
  }

  private edit(change: (documents: readonly SferaDocument[]) => EditResult): void {
    const before = this.documentsState();
    const after = cloneDocuments(before);
    const result = change(after);
    if (!result.ok) {
      this.messageState.set(result.message);
      return;
    }
    const changes: FileChange[] = [];
    after.forEach((document, index) => {
      const oldText = serializeSferaDocument(before[index]);
      const newText = serializeSferaDocument(document);
      if (oldText !== newText) {
        changes.push({ fileName: document.fileName, hunks: diffLines(oldText, newText) });
      }
    });
    this.documentsState.set(after);
    this.lastChangesState.set(changes);
    this.messageState.set(undefined);
  }
}

function secureRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}
