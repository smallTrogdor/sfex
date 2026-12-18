import {
  buildNewJourneyFiles,
  refuseNewJourneyFiles,
  sameVersion,
  type CreateRefusal,
  type ExistingSegmentProfile,
  type JourneyFileSetInventory,
  type NewJourneyFiles,
  type SegmentProfileIdentification,
} from '../domain';
import { sortJourneyFiles } from './journey-files';
import {
  segmentProfileIdentification,
  uniqueName,
  type JourneyFileSetContent,
} from './journey-import';
import { parseJourneyFile, type JourneyFile } from './sfera-file';
import { children, childText, firstChild } from './sfera-xml-lookup';
import { insertTree } from './xml-edit';

/** Whether the Add JourneyFiles flow created its files, or why it created none. */
export type CreateResult =
  { readonly ok: true } | { readonly ok: false; readonly refusal: CreateRefusal };

/** The `IM_ID` and the `TC_RU_ID` that the Add JourneyFiles form starts with. */
export interface SuggestedCompanyIds {
  readonly imId: string;
  readonly ruId: string;
}

// The children that the XSD sequence of a JourneyProfile puts after its SegmentProfileReferences.
const AFTER_SEGMENT_PROFILE_REFERENCES = [
  'General_JP_Information',
  'AlternativeItinerary',
  'teltsi_InterruptionPoint',
];

/** What the Journey file set holds that limits what the Add JourneyFiles flow may create. */
export function journeyFileSetInventory(
  documents: readonly JourneyFile[],
): JourneyFileSetInventory {
  const files = sortJourneyFiles(documents);
  return {
    hasJourneyProfile: files.journeyProfile !== undefined,
    hasTrainCharacteristics: files.trainCharacteristics !== undefined,
    segmentProfiles: files.segmentProfiles.map(({ xml }): ExistingSegmentProfile => {
      const imId = childText(firstChild(xml.documentElement, 'SP_Zone'), 'IM_ID');
      return {
        ...segmentProfileIdentification(xml.documentElement),
        ...(imId === undefined ? {} : { imId }),
      };
    }),
  };
}

/**
 * The first `IM_ID` and the first `TC_RU_ID` in the JourneyFiles, in the order of the Journey file
 * set. A Journey file set without one gives an empty text, because the client never makes up a
 * company.
 */
export function suggestCompanyIds(documents: readonly JourneyFile[]): SuggestedCompanyIds {
  const first = (name: string): string =>
    documents
      .map(({ xml }) => xml.getElementsByTagNameNS('*', name)[0]?.textContent?.trim())
      .find((text) => !!text) ?? '';
  return { imId: first('IM_ID'), ruId: first('TC_RU_ID') };
}

/**
 * Creates the JourneyFiles of the form and adds them to the Journey file set, each with an empty
 * Baseline. A JourneyProfile that is already in the Journey file set gets one
 * SegmentProfileReference per new SegmentProfile after its last one. A refused request changes
 * nothing.
 *
 * The JourneyProfile of the given Journey file set changes in place, so the caller passes copies.
 */
export function createJourneyFiles(
  journeyFileSet: JourneyFileSetContent,
  request: NewJourneyFiles,
):
  | { readonly ok: true; readonly journeyFileSet: JourneyFileSetContent }
  | { readonly ok: false; readonly refusal: CreateRefusal } {
  const inventory = journeyFileSetInventory(journeyFileSet.documents);
  const refusal = refuseNewJourneyFiles(request, inventory);
  if (refusal) {
    return { ok: false, refusal };
  }
  const journeyProfile = sortJourneyFiles(journeyFileSet.documents).journeyProfile;
  const documents = [...journeyFileSet.documents];
  const baselines = new Map(journeyFileSet.baselines);
  const encoder = new TextEncoder();
  for (const { fileName, root, content } of buildNewJourneyFiles(
    request,
    inventory.segmentProfiles,
  )) {
    const name = uniqueName(fileName, new Set(documents.map((document) => document.fileName)));
    const file = parseJourneyFile(name, root, encoder.encode(content));
    if (file) {
      documents.push(file);
      baselines.set(name, '');
    }
  }
  if (journeyProfile) {
    const root = journeyProfile.xml.documentElement;
    for (const segmentProfile of request.segmentProfiles) {
      const references = children(root, 'SegmentProfileReference');
      // A SegmentProfile created for a missing reference resolves that reference.
      if (references.some((reference) => refersTo(reference, segmentProfile))) {
        continue;
      }
      const last = references.at(-1);
      const next = last
        ? (last.nextElementSibling ?? undefined)
        : children(root).find((child) =>
            AFTER_SEGMENT_PROFILE_REFERENCES.includes(child.localName),
          );
      insertTree(
        root,
        {
          name: 'SegmentProfileReference',
          attributes: {
            SP_ID: segmentProfile.spId.trim(),
            SP_VersionMajor: segmentProfile.versionMajor,
            ...(segmentProfile.versionMinor === undefined
              ? {}
              : { SP_VersionMinor: segmentProfile.versionMinor }),
          },
          children: [{ name: 'SP_Zone', children: [{ name: 'IM_ID', text: request.imId.trim() }] }],
        },
        next,
      );
    }
  }
  return { ok: true, journeyFileSet: { documents, baselines } };
}

function refersTo(
  reference: Element,
  { spId, versionMajor, versionMinor }: SegmentProfileIdentification,
): boolean {
  return (
    reference.getAttribute('SP_ID') === spId.trim() &&
    sameVersion(reference.getAttribute('SP_VersionMajor'), versionMajor) &&
    sameVersion(reference.getAttribute('SP_VersionMinor'), versionMinor)
  );
}
