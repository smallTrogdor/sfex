import {
  generateSegmentProfileId,
  isRemovable,
  isSegmentProfileLength,
  removalMove,
} from '../domain';
import { uniqueId } from './journey-add';
import { sortJourneyFiles, type JourneyFiles } from './journey-files';
import { moveSegmentBoundary } from './journey-move';
import { indexJourney, projectSegmentProfiles } from './journey-projection';
import { readSferaFile, type SferaDocument } from './sfera-file';
import { children, lookUpJourney, sameSegmentProfile } from './sfera-xml-lookup';
import { insertTree, removeElement } from './xml-edit';

/** The only `SP_Zone` an inserted SegmentProfile gets. */
const IM_ID = '1285';

// The JourneyProfile children that the XSD sequence puts after the SegmentProfileReferences.
const AFTER_SEGMENT_PROFILE_REFERENCES = [
  'General_JP_Information',
  'AlternativeItinerary',
  'teltsi_InterruptionPoint',
];

/**
 * Inserts an empty SegmentProfile into the JourneyProfile, as a new SegmentProfileReference before
 * the one at `position`, or after the last one. Returns the new file for the caller to keep, and
 * nothing when there is no JourneyProfile, the position is no gap or the length is not whole
 * metres above 0. A blank name leaves `SP_Name` out.
 */
export function insertSegmentProfile(
  files: JourneyFiles,
  position: number,
  length: number,
  name: string,
  random: () => number,
): SferaDocument | undefined {
  const root = files.journeyProfile?.xml.documentElement;
  const references = children(root, 'SegmentProfileReference');
  if (
    !root ||
    !isSegmentProfileLength(length) ||
    !Number.isInteger(position) ||
    position < 0 ||
    position > references.length
  ) {
    return undefined;
  }
  const id = uniqueId(
    generateSegmentProfileId,
    random,
    [...references, ...files.segmentProfiles.map((document) => document.xml.documentElement)].map(
      (element) => element.getAttribute('SP_ID'),
    ),
  );
  const read = readSferaFile(
    `SFERA_SP_${id}.xml`,
    `<?xml version="1.0" encoding="UTF-8"?>
<SegmentProfile SP_ID="${id}" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="${length}" SP_Status="Valid">
    <SP_Zone>
        <IM_ID>${IM_ID}</IM_ID>
    </SP_Zone>
</SegmentProfile>`,
  );
  if (!read.ok) {
    return undefined;
  }
  const trimmedName = name.trim();
  if (trimmedName) {
    read.document.xml.documentElement.setAttribute('SP_Name', trimmedName);
  }
  insertTree(
    root,
    {
      name: 'SegmentProfileReference',
      attributes: {
        SP_ID: id,
        SP_VersionMajor: '1',
        SP_VersionMinor: '0',
        SP_Direction: 'Nominal',
      },
      children: [{ name: 'SP_Zone', children: [{ name: 'IM_ID', text: IM_ID }] }],
    },
    references[position] ??
      children(root).find((child) => AFTER_SEGMENT_PROFILE_REFERENCES.includes(child.localName)),
  );
  return { ...read.document, inserted: true };
}

/**
 * Removes a SegmentProfile that was inserted since the last upload, and its SegmentProfileReference.
 * Its JourneyPoints join the SegmentProfile above, or the one below when it is the first. Returns
 * the removed file, or nothing, and then the caller discards the edit, when no inserted
 * SegmentProfile has the id or its JourneyPoints cannot move to the neighbour.
 */
export function removeSegmentProfile(
  files: JourneyFiles,
  segmentProfileId: string,
): SferaDocument | undefined {
  const removed = files.segmentProfiles.find(
    (document) =>
      document.inserted && document.xml.documentElement.getAttribute('SP_ID') === segmentProfileId,
  );
  const references = children(files.journeyProfile?.xml.documentElement, 'SegmentProfileReference');
  const reference = references.find(
    (candidate) => removed && sameSegmentProfile(candidate, removed.xml.documentElement),
  );
  if (!removed || !reference) {
    return undefined;
  }
  const segmentIndex = references.indexOf(reference);
  const entries = indexJourney(files);
  if (
    !isRemovable(
      projectSegmentProfiles(files),
      entries.map(({ point }) => point),
      segmentIndex,
    )
  ) {
    return undefined;
  }
  const cards = entries.filter(({ point }) => point.segmentIndex === segmentIndex).length;
  if (cards > 0) {
    const move = removalMove(segmentIndex, cards);
    if (moveSegmentBoundary(entries, files, move.segmentIndex, move.cards) !== cards) {
      return undefined;
    }
  }
  removeElement(reference);
  return removed;
}

/**
 * The documents as the export writes them: an inserted SegmentProfile without JourneyPoints and
 * its SegmentProfileReference are left out. The given documents stay as they are.
 */
export function documentsToExport(documents: readonly SferaDocument[]): readonly SferaDocument[] {
  const files = sortJourneyFiles(documents);
  const withPoints = new Set(
    lookUpJourney(files)
      .filter(({ servicePoints, signals }) => servicePoints.length + signals.length > 0)
      .map(({ segmentProfile }) => segmentProfile),
  );
  const left = files.segmentProfiles.filter(
    (document) => document.inserted && !withPoints.has(document.xml.documentElement),
  );
  const { journeyProfile } = files;
  if (left.length === 0 || !journeyProfile) {
    return documents;
  }
  const xml = journeyProfile.xml.cloneNode(true) as Document;
  for (const reference of children(xml.documentElement, 'SegmentProfileReference')) {
    if (left.some((document) => sameSegmentProfile(reference, document.xml.documentElement))) {
      removeElement(reference);
    }
  }
  return documents
    .filter((document) => !left.includes(document))
    .map((document) => (document === journeyProfile ? { ...document, xml } : document));
}
