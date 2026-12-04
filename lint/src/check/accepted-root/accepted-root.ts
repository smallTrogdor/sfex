import type { AcceptedRootDiagnostic, RootElement } from '../../model';

/**
 * The root elements that lint treats as a SFERA file, by their names in the SFERA XSD. The lint
 * glossary defines the accepted roots. The XSD has no target namespace, so an accepted root has
 * no namespace.
 */
const ACCEPTED_ROOT_NAMES: ReadonlySet<string> = new Set([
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
]);

/**
 * The hint of every accepted-root diagnostic. It lists the accepted roots and does not guess which
 * one the user meant.
 */
const ACCEPTED_ROOT_HINT = `Change the root element to one of ${[...ACCEPTED_ROOT_NAMES]
  .map((name) => `'${name}'`)
  .join(', ')}. An accepted root has no namespace.`;

/**
 * Runs the accepted-root check on the root element of one well-formed document. Returns one
 * diagnostic if the root is not an accepted root, and no diagnostic otherwise.
 */
export function checkAcceptedRoot(key: string, root: RootElement): AcceptedRootDiagnostic[] {
  const { name, namespace } = root;
  if (namespace === '' && ACCEPTED_ROOT_NAMES.has(name)) {
    return [];
  }
  const inNamespace = namespace === '' ? '' : ` in the namespace '${namespace}'`;
  return [
    {
      key,
      ruleId: 'accepted-root',
      severity: 'error',
      message: `The root element '${name}'${inNamespace} is not an accepted root.`,
      line: root.line,
      hint: ACCEPTED_ROOT_HINT,
    },
  ];
}
