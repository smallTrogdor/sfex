// PROTOTYPE (TC tab): reads and edits the TrainCharacteristics of the Journey. Throwaway with the
// prototype on prototype/tc-tab.
import type { JourneyFile } from './sfera-file';

/** The TC_Features attributes that TMS VAD and das_client both use. */
export type TrainFeature =
  | 'trainCategoryCode'
  | 'trainLength'
  | 'trainMaxSpeed'
  | 'brakedWeightPercentage';

export const TRAIN_FEATURES: readonly TrainFeature[] = [
  'trainCategoryCode',
  'trainLength',
  'trainMaxSpeed',
  'brakedWeightPercentage',
];

export interface TrainCharacteristicsView {
  readonly fileName: string;
  readonly id: string;
  readonly versionMajor: string;
  readonly versionMinor: string | undefined;
  readonly ruId: string;
  readonly features: Readonly<Record<TrainFeature, string | undefined>>;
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
          TRAIN_FEATURES.map((name) => [name, features?.getAttribute(name) ?? undefined]),
        ) as Record<TrainFeature, string | undefined>,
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
  return ranges.map((range, index) => ({
    ...range,
    endSegment: ranges[index + 1]?.startSegment ?? references.length,
  }));
}
