// PROTOTYPE (TC tab): reads and edits the TrainCharacteristics of the Journey. Throwaway with the
// prototype on prototype/tc-tab.
import type { JourneyFile } from './sfera-file';

/** The TC_Features attributes that TMS VAD and das_client both use. */
export type TrainFeature = string;

export interface TrainCharacteristicsView {
  readonly fileName: string;
  readonly id: string;
  readonly versionMajor: string;
  readonly versionMinor: string | undefined;
  readonly ruId: string;
  readonly features: Readonly<Record<string, string | undefined>>;
}

export function readTrainCharacteristics(
  documents: readonly JourneyFile[],
): TrainCharacteristicsView[] {
  return documents
    .filter((document) => document.root === 'TrainCharacteristics')
    .map((document) => {
      const root = document.xml.documentElement;
      const features = root.getElementsByTagName('TC_Features')[0];
      return {
        fileName: document.fileName,
        id: root.getAttribute('TC_ID') ?? '',
        versionMajor: root.getAttribute('TC_VersionMajor') ?? '',
        versionMinor: root.getAttribute('TC_VersionMinor') ?? undefined,
        ruId: root.getElementsByTagName('TC_RU_ID')[0]?.textContent ?? '',
        features: Object.fromEntries(
          Array.from(features?.attributes ?? []).map((attribute) => [attribute.name, attribute.value]),
        ),
      };
    })
    .sort((a, b) => a.fileName.localeCompare(b.fileName));
}

/** Sets a TC_Features attribute, or removes it when the value is empty. */
export function setTrainFeature(document: JourneyFile, name: TrainFeature, value: string): void {
  const features = document.xml.documentElement.getElementsByTagName('TC_Features')[0];
  if (!features) {
    return;
  }
  if (value.trim() === '') {
    features.removeAttribute(name);
  } else {
    features.setAttribute(name, value.trim());
  }
}

export function setRuId(document: JourneyFile, value: string): void {
  const ruId = document.xml.documentElement.getElementsByTagName('TC_RU_ID')[0];
  if (ruId) {
    ruId.textContent = value.trim();
  }
}

/**
 * One range of the Train Characteristics view: from the SegmentProfileReference whose
 * TrainCharacteristicsRef names a TrainCharacteristics other than the one before, to the next such
 * reference or the end of the Journey.
 */
export interface TrainCharacteristicsRange {
  readonly key: string;
  /** The JourneyProfile index of the SegmentProfileReference it starts at. */
  readonly startSegment: number;
  /** The index it ends before. */
  readonly endSegment: number;
  readonly id: string;
  readonly versionMajor: string;
  readonly versionMinor: string | undefined;
  readonly ruId: string;
  /** The file name of the TrainCharacteristics it refers to. Undefined while unresolved. */
  readonly fileName: string | undefined;
  /** Whether no TrainCharacteristicsRef covers these SegmentProfileReferences. */
  readonly uncovered?: boolean;
}

export function readTrainCharacteristicsRanges(
  documents: readonly JourneyFile[],
): TrainCharacteristicsRange[] {
  const journeyProfile = documents.find((document) => document.root === 'JourneyProfile');
  if (!journeyProfile) {
    return [];
  }
  const files = readTrainCharacteristics(documents);
  const references = Array.from(journeyProfile.xml.documentElement.children).filter(
    (child) => child.localName === 'SegmentProfileReference',
  );
  const ranges: Omit<TrainCharacteristicsRange, 'endSegment'>[] = [];
  references.forEach((reference, index) => {
    const ref = Array.from(reference.children).find(
      (child) => child.localName === 'TrainCharacteristicsRef',
    );
    if (!ref) {
      return;
    }
    const id = ref.getAttribute('TC_ID') ?? '';
    const versionMajor = ref.getAttribute('TC_VersionMajor') ?? '';
    const versionMinor = ref.getAttribute('TC_VersionMinor') ?? undefined;
    const last = ranges.at(-1);
    if (
      last &&
      last.id === id &&
      last.versionMajor === versionMajor &&
      last.versionMinor === versionMinor
    ) {
      return;
    }
    const file = files.find(
      (tc) =>
        tc.id === id &&
        tc.versionMajor === versionMajor &&
        (versionMinor === undefined || (tc.versionMinor ?? '0') === versionMinor),
    );
    ranges.push({
      key: `tc-range-${index}`,
      startSegment: index,
      id,
      versionMajor,
      versionMinor,
      ruId: ref.getElementsByTagName('TC_RU_ID')[0]?.textContent ?? '',
      fileName: file?.fileName,
    });
  });
  const covered = ranges.map((range, index) => ({
    ...range,
    endSegment: ranges[index + 1]?.startSegment ?? references.length,
  }));
  const firstStart = covered[0]?.startSegment ?? references.length;
  if (firstStart > 0) {
    covered.unshift({
      key: 'tc-uncovered',
      startSegment: 0,
      endSegment: firstStart,
      id: '',
      versionMajor: '',
      versionMinor: undefined,
      ruId: '',
      fileName: undefined,
      uncovered: true,
    });
  }
  return covered;
}

/** The text of a new TrainCharacteristics with an empty TC_Features. */
export function newTrainCharacteristicsText(id: string, ruId: string, major = '0', minor: string | undefined = '0'): string {
  const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return (
    '<?xml version="1.0"?>\n' +
    `<TrainCharacteristics TC_ID="${escape(id)}" TC_VersionMajor="${escape(major)}"${minor === undefined ? '' : ` TC_VersionMinor="${escape(minor)}"`}>\n` +
    `  <TC_RU_ID>${escape(ruId)}</TC_RU_ID>\n` +
    '  <TC_Features/>\n' +
    '</TrainCharacteristics>\n'
  );
}

/** Puts a TrainCharacteristicsRef on the SegmentProfileReference, in XSD order. */
export function referTrainCharacteristics(
  journeyProfile: JourneyFile,
  segmentIndex: number,
  tc: { readonly id: string; readonly versionMajor: string; readonly versionMinor?: string; readonly ruId: string },
): void {
  const xml = journeyProfile.xml;
  const reference = Array.from(xml.documentElement.children).filter(
    (child) => child.localName === 'SegmentProfileReference',
  )[segmentIndex];
  if (!reference) {
    return;
  }
  const ref = xml.createElementNS(reference.namespaceURI, 'TrainCharacteristicsRef');
  ref.setAttribute('TC_ID', tc.id);
  ref.setAttribute('TC_VersionMajor', tc.versionMajor);
  if (tc.versionMinor !== undefined) {
    ref.setAttribute('TC_VersionMinor', tc.versionMinor);
  }
  ref.setAttribute('location', '0');
  const ruId = xml.createElementNS(reference.namespaceURI, 'TC_RU_ID');
  ruId.textContent = tc.ruId;
  ref.appendChild(ruId);
  const before = Array.from(reference.children).find(
    (child) => child.localName === 'ChangeReason' || child.localName === 'JP_ContextInformation',
  );
  reference.insertBefore(ref, before ?? null);
}
