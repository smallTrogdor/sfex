/**
 * The accepted roots: the root elements that lint treats as a SFERA file. The lint glossary
 * defines the term. The SFERA XSD has no target namespace, so an accepted root has no namespace
 * and this module speaks only about the local name.
 *
 * Lint exposes the list and the membership predicate so that callers can mirror the policy of
 * the accepted-root check without carrying their own copy. The accepted-root check in
 * `src/lint.ts` reads from the same data, so the two cannot drift.
 */

/**
 * The names of the accepted roots, in insertion order: the six SFERA message elements, the three
 * bare profile roots, the ground-to-board event payload and Related Train Information.
 */
export const acceptedRoots = [
  // The six SFERA message elements.
  'SFERA_B2G_EventMessage',
  'SFERA_B2G_ReplyMessage',
  'SFERA_B2G_RequestMessage',
  'SFERA_G2B_EventMessage',
  'SFERA_G2B_ReplyMessage',
  'SFERA_G2B_RequestMessage',
  // The roots of a bare profile.
  'JourneyProfile',
  'SegmentProfile',
  'TrainCharacteristics',
  // The ground-to-board event payload and Related Train Information.
  'G2B_EventPayload',
  'RelatedTrainInformation',
] as const satisfies readonly string[];

/** The name of one accepted root. */
export type AcceptedRoot = (typeof acceptedRoots)[number];

/** Lookup set built once, so that membership is a hash lookup and not a linear scan. */
const acceptedRootSet: ReadonlySet<string> = new Set(acceptedRoots);

/**
 * Tells whether a root element name is an accepted root. Accepts any string and narrows to
 * `AcceptedRoot` when it returns true. The name has no namespace, in line with the SFERA XSD.
 */
export function isAcceptedRoot(name: string): name is AcceptedRoot {
  return acceptedRootSet.has(name);
}
