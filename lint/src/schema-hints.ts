/**
 * Hints for schema diagnostics. The classifier recognises the kind of problem in one message of
 * the engine and finds the names in its text. `hintFor` builds the hint from those names alone.
 * Lint looks nothing up in the XSD for a hint.
 *
 * The engine does not expose its numeric error code, so the classifier matches the engine's
 * English text (ADR 0001). The case table in `test/schema-hint-cases.ts` holds every matched
 * sentence, and a test fails when the engine changes one of them.
 */

/** A kind of problem that the classifier recognises, with the names found in the message. */
export type SchemaProblem =
  | { readonly kind: 'missing-attribute'; readonly element: string; readonly attribute: string }
  | { readonly kind: 'attribute-not-allowed'; readonly element: string; readonly attribute: string }
  | {
      readonly kind: 'unexpected-element';
      readonly element: string;
      /**
       * The elements that the engine lists as allowed at the position. The list is empty when no
       * element is allowed there, and it may be cut off (see `MOST_LISTED`).
       */
      readonly allowed: readonly string[];
    }
  | {
      readonly kind: 'missing-child';
      readonly element: string;
      /** The children that the engine lists as allowed next. The list has at least one name. */
      readonly allowed: readonly string[];
    }
  | { readonly kind: 'text-not-allowed'; readonly element: string }
  | { readonly kind: 'elements-not-allowed'; readonly element: string };

/**
 * The engine lists at most ten allowed elements and does not say when it leaves some out. A list
 * of this length may be incomplete.
 */
const MOST_LISTED = 10;

/**
 * The engine starts a message with the element and, for a problem with an attribute, the attribute.
 * A name in another namespace has the form `{namespace}name`.
 */
const ELEMENT = String.raw`^Element '([^']+)'`;
/** The list of allowed elements, as in `Expected is ( A )` or `Expected is one of ( A, B )`. */
const EXPECTED = String.raw`Expected is (?:one of )?\( (.+) \)\.`;

const MISSING_ATTRIBUTE = new RegExp(
  String.raw`${ELEMENT}: The attribute '([^']+)' is required but missing\.$`,
);
const ATTRIBUTE_NOT_ALLOWED = new RegExp(
  String.raw`${ELEMENT}, attribute '([^']+)': The attribute '\2' is not allowed\.$`,
);
// One sentence covers an unknown element, a repeated element and an element in the wrong order.
const UNEXPECTED_ELEMENT = new RegExp(
  String.raw`${ELEMENT}: This element is not expected\.(?: ${EXPECTED})?$`,
);
const MISSING_CHILD = new RegExp(String.raw`${ELEMENT}: Missing child element\(s\)\. ${EXPECTED}$`);
const TEXT_NOT_ALLOWED = new RegExp(
  String.raw`${ELEMENT}: Character content other than whitespace is not allowed because the content type is 'element-only'\.$`,
);
const ELEMENTS_NOT_ALLOWED = new RegExp(
  String.raw`${ELEMENT}: Element content is not allowed, because the type definition is simple\.$`,
);

/** Splits the list of allowed elements that the engine writes between the brackets. */
function allowedElements(list: string | undefined): string[] {
  return list === undefined ? [] : list.split(', ');
}

/**
 * Recognises the kind of problem in one message of schema validation. Returns `undefined` when
 * the message matches no kind.
 */
export function classifySchemaMessage(message: string): SchemaProblem | undefined {
  let match: RegExpExecArray | null;
  if ((match = MISSING_ATTRIBUTE.exec(message))) {
    return { kind: 'missing-attribute', element: match[1]!, attribute: match[2]! };
  }
  if ((match = ATTRIBUTE_NOT_ALLOWED.exec(message))) {
    return { kind: 'attribute-not-allowed', element: match[1]!, attribute: match[2]! };
  }
  if ((match = UNEXPECTED_ELEMENT.exec(message))) {
    return { kind: 'unexpected-element', element: match[1]!, allowed: allowedElements(match[2]) };
  }
  if ((match = MISSING_CHILD.exec(message))) {
    return { kind: 'missing-child', element: match[1]!, allowed: allowedElements(match[2]) };
  }
  if ((match = TEXT_NOT_ALLOWED.exec(message))) {
    return { kind: 'text-not-allowed', element: match[1]! };
  }
  if ((match = ELEMENTS_NOT_ALLOWED.exec(message))) {
    return { kind: 'elements-not-allowed', element: match[1]! };
  }
  return undefined;
}

/** Puts a name from the message in quotes, and names its namespace when it has one. */
function quoteName(name: string): string {
  const match = /^\{([^}]*)\}(.+)$/.exec(name);
  return match ? `'${match[2]}' in the namespace '${match[1]}'` : `'${name}'`;
}

/** Puts each name of a list in quotes and joins them. */
function quoteNames(names: readonly string[]): string {
  return names.map(quoteName).join(', ');
}

/** Says which elements are allowed at the position of an unexpected element. */
function allowedAtPosition(allowed: readonly string[]): string {
  if (allowed.length === 0) {
    return 'At this position no element is allowed.';
  }
  if (allowed.length === 1) {
    return `At this position the allowed element is ${quoteNames(allowed)}.`;
  }
  const verb = allowed.length >= MOST_LISTED ? 'include' : 'are';
  return `At this position the allowed elements ${verb} ${quoteNames(allowed)}.`;
}

/** Builds the hint for a recognised problem. The hint is never an empty string. */
export function hintFor(problem: SchemaProblem): string {
  const element = quoteName(problem.element);
  switch (problem.kind) {
    case 'missing-attribute':
      return `Add the attribute ${quoteName(problem.attribute)} to ${element}.`;
    case 'attribute-not-allowed':
      return `Remove the attribute ${quoteName(problem.attribute)} from ${element}.`;
    case 'unexpected-element':
      return `Remove ${element} or move it. ${allowedAtPosition(problem.allowed)}`;
    case 'missing-child': {
      const oneOf = problem.allowed.length === 1 ? '' : 'one of ';
      return `Add ${oneOf}${quoteNames(problem.allowed)} inside ${element}.`;
    }
    case 'text-not-allowed':
      return `Remove the text inside ${element}. It may contain only elements.`;
    case 'elements-not-allowed':
      return `Remove the elements inside ${element}. It may contain only text.`;
  }
}
