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
