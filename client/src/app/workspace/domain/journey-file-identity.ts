import { versionKey } from './version-match';
import type { JourneyFileRoot } from './journey-file-root';

/** The attributes that identify a SegmentProfile or a TrainCharacteristics, by root. */
const IDENTIFICATION_PREFIXES: Partial<Record<JourneyFileRoot, string>> = {
  SegmentProfile: 'SP',
  TrainCharacteristics: 'TC',
};

/**
 * What identifies a JourneyFile in the Journey file set. A JourneyFile replaces the one with the
 * same identity. A SegmentProfile or a TrainCharacteristics is identified by its root, id and both
 * versions, which compare as integers. The Journey file set has one JourneyProfile. Any other
 * JourneyFile, and a SegmentProfile or TrainCharacteristics without its id or major version, is
 * identified by the name it was uploaded under.
 */
export function journeyFileIdentity(
  root: JourneyFileRoot,
  uploadedName: string,
  attribute: (name: string) => string | null,
): string {
  if (root === 'JourneyProfile') {
    return root;
  }
  const prefix = IDENTIFICATION_PREFIXES[root];
  const id = prefix && attribute(`${prefix}_ID`);
  const major = prefix && attribute(`${prefix}_VersionMajor`);
  if (!prefix || id === null || major === null) {
    return JSON.stringify(['file', uploadedName]);
  }
  return JSON.stringify([
    root,
    id,
    versionKey(major),
    versionKey(attribute(`${prefix}_VersionMinor`)),
  ]);
}
