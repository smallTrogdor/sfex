import {
  newTrainCharacteristicsFile,
  TRAIN_FEATURES,
  trainCharacteristicsRanges,
  type TrainCharacteristics,
  type TrainCharacteristicsField,
  type TrainCharacteristicsRange,
  type TrainCharacteristicsRef,
  type TrainFeature,
} from '../domain';
import { sortJourneyFiles } from './journey-files';
import { uniqueName } from './journey-import';
import { parseJourneyFile, type JourneyFile } from './sfera-file';
import { children, firstChild } from './sfera-xml-lookup';
import { insertChild, insertTree, setOrRemoveAttribute } from './xml-edit';

// The children that the XSD sequence of a SegmentProfileReference puts after its
// TrainCharacteristicsRefs.
const AFTER_TRAIN_CHARACTERISTICS_REFS = ['ChangeReason', 'JP_ContextInformation'];

const FEATURES: ReadonlySet<string> = new Set(TRAIN_FEATURES);

/** The TrainCharacteristics of the Journey file set, by file name. */
export function readTrainCharacteristics(
  documents: readonly JourneyFile[],
): TrainCharacteristics[] {
  return documents
    .filter((document) => document.root === 'TrainCharacteristics')
    .map(({ fileName, xml }) => {
      const root = xml.documentElement;
      const features = firstChild(root, 'TC_Features');
      const versionMinor = root.getAttribute('TC_VersionMinor');
      return {
        fileName,
        id: root.getAttribute('TC_ID') ?? '',
        versionMajor: root.getAttribute('TC_VersionMajor') ?? '',
        ...(versionMinor === null ? {} : { versionMinor }),
        ruId: firstChild(root, 'TC_RU_ID')?.textContent?.trim() ?? '',
        features: Object.fromEntries(
          Array.from(features?.attributes ?? [])
            .filter((attribute) => FEATURES.has(attribute.name))
            .map((attribute) => [attribute.name as TrainFeature, attribute.value]),
        ),
      };
    })
    .sort((a, b) => a.fileName.localeCompare(b.fileName));
}

/** The ranges of the TrainCharacteristics view. Without a JourneyProfile there are none. */
export function readTrainCharacteristicsRanges(
  documents: readonly JourneyFile[],
): TrainCharacteristicsRange[] {
  const journeyProfile = sortJourneyFiles(documents).journeyProfile;
  if (!journeyProfile) {
    return [];
  }
  const refs = segmentProfileReferences(journeyProfile).map(
    (reference): TrainCharacteristicsRef | undefined => {
      const ref = firstChild(reference, 'TrainCharacteristicsRef');
      if (!ref) {
        return undefined;
      }
      const versionMinor = ref.getAttribute('TC_VersionMinor');
      return {
        id: ref.getAttribute('TC_ID') ?? '',
        versionMajor: ref.getAttribute('TC_VersionMajor') ?? '',
        ...(versionMinor === null ? {} : { versionMinor }),
        ruId: firstChild(ref, 'TC_RU_ID')?.textContent?.trim() ?? '',
      };
    },
  );
  return trainCharacteristicsRanges(refs, readTrainCharacteristics(documents));
}

/**
 * Sets a `TC_Features` attribute, or removes it when the value is empty. `ruId` sets the text of
 * `TC_RU_ID` instead. Everything else in the file stays as it is.
 */
export function setTrainCharacteristicsValue(
  document: JourneyFile,
  field: TrainCharacteristicsField,
  value: string,
): void {
  const root = document.xml.documentElement;
  if (field === 'ruId') {
    const ruId = firstChild(root, 'TC_RU_ID') ?? insertChild(root, 'TC_RU_ID', ['TC_Features']);
    ruId.textContent = value.trim();
    return;
  }
  const features = firstChild(root, 'TC_Features');
  if (features) {
    setOrRemoveAttribute(features, field, value);
  } else if (value.trim()) {
    insertChild(root, 'TC_Features', []).setAttribute(field, value.trim());
  }
}

/**
 * Adds a TrainCharacteristics with the identity, an empty `TC_Features` and an empty Baseline.
 * Its file name is the one the Add JourneyFiles form gives, made unique in the Journey file set.
 */
export function addTrainCharacteristicsFile(
  documents: JourneyFile[],
  baselines: Map<string, string>,
  identity: TrainCharacteristicsRef,
): void {
  const created = newTrainCharacteristicsFile(identity);
  const fileName = uniqueName(
    created.fileName,
    new Set(documents.map((document) => document.fileName)),
  );
  const file = parseJourneyFile(fileName, created.root, new TextEncoder().encode(created.content));
  if (file) {
    documents.push(file);
    baselines.set(fileName, '');
  }
}

/**
 * Adds a TrainCharacteristicsRef to the SegmentProfileReference at the index, where the XSD puts
 * it: after its constraints and before `ChangeReason` and `JP_ContextInformation`.
 */
export function addTrainCharacteristicsRef(
  journeyProfile: JourneyFile,
  segmentIndex: number,
  ref: TrainCharacteristicsRef,
): void {
  const reference = segmentProfileReferences(journeyProfile)[segmentIndex];
  if (!reference) {
    return;
  }
  insertTree(
    reference,
    {
      name: 'TrainCharacteristicsRef',
      attributes: {
        TC_ID: ref.id,
        TC_VersionMajor: ref.versionMajor,
        ...(ref.versionMinor === undefined ? {} : { TC_VersionMinor: ref.versionMinor }),
        location: '0',
      },
      children: [{ name: 'TC_RU_ID', text: ref.ruId.trim() }],
    },
    children(reference).find((child) => AFTER_TRAIN_CHARACTERISTICS_REFS.includes(child.localName)),
  );
}

function segmentProfileReferences(journeyProfile: JourneyFile): Element[] {
  return children(journeyProfile.xml.documentElement, 'SegmentProfileReference');
}
