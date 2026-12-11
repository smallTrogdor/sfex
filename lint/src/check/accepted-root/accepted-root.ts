import {
  ACCEPTED_ROOT_NAMES,
  isAcceptedRoot,
  type AcceptedRootDiagnostic,
  type RootElement,
} from '../../model';

/**
 * The hint of every accepted-root diagnostic. It lists the accepted roots and does not guess which
 * one the user meant.
 */
const ACCEPTED_ROOT_HINT = `Change the root element to one of ${ACCEPTED_ROOT_NAMES.map(
  (name) => `'${name}'`,
).join(', ')}. An accepted root has no namespace.`;

/**
 * Runs the accepted-root check on the root element of one well-formed document. Returns one
 * diagnostic if the root is not an accepted root, and no diagnostic otherwise. Import reads the
 * same list of accepted roots, so lint accepts the files that the client takes (ADR 0007).
 */
export function checkAcceptedRoot(key: string, root: RootElement): AcceptedRootDiagnostic[] {
  const { name, namespace } = root;
  if (isAcceptedRoot(name, namespace)) {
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
