/**
 * The AcceptedRoots, by their names in the SFERA XSD. The root glossary defines them. The
 * accepted-root check and import read this one list, so lint and the client accept the same files.
 * The XSD has no target namespace, so an AcceptedRoot has no namespace.
 */
export const ACCEPTED_ROOT_NAMES = [
  // The roots of a BareSourceFile: JourneyProfile, SegmentProfile and TrainCharacteristics, then
  // the roots of an AuxiliaryJourneyFile.
  'JourneyProfile',
  'SegmentProfile',
  'TrainCharacteristics',
  'RelatedTrainInformation',
  'G2B_EventPayload',
  // The ground-to-board messages that carry JourneyFiles.
  'SFERA_G2B_ReplyMessage',
  'SFERA_G2B_EventMessage',
] as const;

/** The root of a JourneyFile. A JourneyFile is never a message. */
export type JourneyFileRoot = Exclude<
  (typeof ACCEPTED_ROOT_NAMES)[number],
  'SFERA_G2B_ReplyMessage' | 'SFERA_G2B_EventMessage'
>;

/** Whether an element with this name and namespace is an AcceptedRoot. */
export function isAcceptedRoot(name: string, namespace: string): boolean {
  return namespace === '' && (ACCEPTED_ROOT_NAMES as readonly string[]).includes(name);
}

const JOURNEY_FILE_ROOTS: readonly string[] = ACCEPTED_ROOT_NAMES.filter(
  (name) => !name.startsWith('SFERA_'),
);

/** Whether an element with this name and namespace is the root of a JourneyFile. */
export function isJourneyFileRoot(name: string, namespace: string): name is JourneyFileRoot {
  return namespace === '' && JOURNEY_FILE_ROOTS.includes(name);
}
