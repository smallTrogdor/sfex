/**
 * Hints for schema diagnostics. The classifier recognises the kind of problem in one message of
 * the engine and finds the names and values in its text. `hintFor` builds the hint from those
 * parts alone. Lint looks nothing up in the XSD for a hint.
 *
 * The engine does not expose its numeric error code, so the classifier matches the engine's
 * English text (ADR 0001). The case table in `test/schema-hint-cases.ts` holds every matched
 * sentence, and a test fails when the engine changes one of them.
 */

/** The element whose value is wrong, and the attribute when the value is an attribute value. */
interface ValueOwner {
  readonly element: string;
  readonly attribute?: string;
}

/** A kind of problem that the classifier recognises, with the parts found in the message. */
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
  | { readonly kind: 'elements-not-allowed'; readonly element: string }
  | {
      readonly kind: 'enumeration';
      readonly owner: ValueOwner;
      /** The values of the set, as the engine lists them. The list has at least one value. */
      readonly allowed: readonly string[];
    }
  | { readonly kind: 'pattern'; readonly owner: ValueOwner; readonly pattern: string }
  | {
      readonly kind: 'length';
      readonly owner: ValueOwner;
      readonly facet: 'length' | 'minLength' | 'maxLength';
      /** The allowed length in characters. */
      readonly bound: number;
    }
  | {
      readonly kind: 'range';
      readonly owner: ValueOwner;
      readonly facet: 'minInclusive' | 'maxInclusive';
      /** The bound as the engine writes it. */
      readonly bound: string;
    }
  | {
      readonly kind: 'wrong-type';
      readonly owner: ValueOwner;
      /** The type as the engine names it, or `undefined` for a type without a name. */
      readonly type: string | undefined;
      /**
       * Whether the value starts or ends with whitespace. The engine rejects whitespace around a
       * date, date-time or duration value, which the XSD allows (README, known limitations).
       */
      readonly hasSurroundingWhitespace: boolean;
    };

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
/** The element and, for an attribute value, the attribute. The attribute group may be empty. */
const VALUE_OWNER = String.raw`${ELEMENT}(?:, attribute '([^']+)')?: `;
/**
 * A value from the document. The engine does not escape a quote or a line break in it, so the
 * value ends only where the fixed text after it starts.
 */
const VALUE = String.raw`'[\s\S]*'`;
/** The list of allowed elements, as in `Expected is ( A )` or `Expected is one of ( A, B )`. */
const EXPECTED = String.raw`Expected is (?:one of )?\( (.+) \)\.`;

/** Splits the list of allowed elements that the engine writes between the brackets. */
function allowedElements(list: string | undefined): string[] {
  return list === undefined ? [] : list.split(', ');
}

/** Builds the owner of a value from the element group and the optional attribute group. */
function valueOwner(element: string, attribute: string | undefined): ValueOwner {
  return attribute === undefined ? { element } : { element, attribute };
}

/** The facet that the engine names in a length message, by the words that follow the length. */
const LENGTH_FACETS = {
  'differs from the allowed length': 'length',
  'underruns the allowed minimum length': 'minLength',
  'exceeds the allowed maximum length': 'maxLength',
} as const;

/** The facet that the engine names in a range message, by the words that follow the value. */
const RANGE_FACETS = {
  'less than the minimum': 'minInclusive',
  'greater than the maximum': 'maxInclusive',
} as const;

/** One sentence that the classifier matches, and how to turn the groups of a match into a problem. */
interface Sentence {
  readonly pattern: RegExp;
  readonly toProblem: (groups: readonly (string | undefined)[]) => SchemaProblem;
}

/**
 * Pairs a pattern with a function that takes its groups. The parameter types of `toProblem` say which
 * groups the pattern always fills (`string`) and which it may leave empty (`string | undefined`).
 * The pattern and those types must agree, which the case table checks.
 */
function sentence<Groups extends (string | undefined)[]>(
  pattern: RegExp,
  toProblem: (...groups: Groups) => SchemaProblem,
): Sentence {
  return { pattern, toProblem: (groups) => toProblem(...(groups as Groups)) };
}

const SENTENCES: readonly Sentence[] = [
  sentence(
    new RegExp(String.raw`${ELEMENT}: The attribute '([^']+)' is required but missing\.$`),
    (element: string, attribute: string) => ({ kind: 'missing-attribute', element, attribute }),
  ),
  sentence(
    new RegExp(String.raw`${ELEMENT}, attribute '([^']+)': The attribute '\2' is not allowed\.$`),
    (element: string, attribute: string) => ({ kind: 'attribute-not-allowed', element, attribute }),
  ),
  // One sentence covers an unknown element, a repeated element and an element in the wrong order.
  sentence(
    new RegExp(String.raw`${ELEMENT}: This element is not expected\.(?: ${EXPECTED})?$`),
    (element: string, list: string | undefined) => ({
      kind: 'unexpected-element',
      element,
      allowed: allowedElements(list),
    }),
  ),
  sentence(
    new RegExp(String.raw`${ELEMENT}: Missing child element\(s\)\. ${EXPECTED}$`),
    (element: string, list: string) => ({
      kind: 'missing-child',
      element,
      allowed: allowedElements(list),
    }),
  ),
  sentence(
    new RegExp(
      String.raw`${ELEMENT}: Character content other than whitespace is not allowed because the content type is 'element-only'\.$`,
    ),
    (element: string) => ({ kind: 'text-not-allowed', element }),
  ),
  sentence(
    new RegExp(
      String.raw`${ELEMENT}: Element content is not allowed, because the type definition is simple\.$`,
    ),
    (element: string) => ({ kind: 'elements-not-allowed', element }),
  ),
  sentence(
    new RegExp(
      String.raw`${VALUE_OWNER}\[facet 'enumeration'\] The value ${VALUE} is not an element of the set \{'([\s\S]*)'\}\.$`,
    ),
    (element: string, attribute: string | undefined, set: string) => ({
      kind: 'enumeration',
      owner: valueOwner(element, attribute),
      allowed: set.split("', '"),
    }),
  ),
  sentence(
    new RegExp(
      String.raw`${VALUE_OWNER}\[facet 'pattern'\] The value ${VALUE} is not accepted by the pattern '([\s\S]*)'\.$`,
    ),
    (element: string, attribute: string | undefined, pattern: string) => ({
      kind: 'pattern',
      owner: valueOwner(element, attribute),
      pattern,
    }),
  ),
  sentence(
    new RegExp(
      String.raw`${VALUE_OWNER}\[facet '(?:length|minLength|maxLength)'\] The value has a length of '\d+'; this (${Object.keys(LENGTH_FACETS).join('|')}) of '(\d+)'\.$`,
    ),
    (element: string, attribute: string | undefined, facetWords: string, bound: string) => ({
      kind: 'length',
      owner: valueOwner(element, attribute),
      facet: LENGTH_FACETS[facetWords as keyof typeof LENGTH_FACETS],
      bound: Number(bound),
    }),
  ),
  sentence(
    new RegExp(
      String.raw`${VALUE_OWNER}\[facet '(?:minInclusive|maxInclusive)'\] The value ${VALUE} is (${Object.keys(RANGE_FACETS).join('|')}) value allowed \('([^']*)'\)\.$`,
    ),
    (element: string, attribute: string | undefined, facetWords: string, bound: string) => ({
      kind: 'range',
      owner: valueOwner(element, attribute),
      facet: RANGE_FACETS[facetWords as keyof typeof RANGE_FACETS],
      bound,
    }),
  ),
  // The engine names no type when the XSD declares the type inside the element or attribute.
  sentence(
    new RegExp(
      String.raw`${VALUE_OWNER}'([\s\S]*)' is not a valid value of the (?:atomic type '([^']+)'|local atomic type)\.$`,
    ),
    (element: string, attribute: string | undefined, value: string, type: string | undefined) => ({
      kind: 'wrong-type',
      owner: valueOwner(element, attribute),
      type,
      hasSurroundingWhitespace: value.trim() !== value,
    }),
  ),
];

/**
 * Recognises the kind of problem in one message of schema validation. Returns `undefined` when
 * the message matches no kind.
 */
export function classifySchemaMessage(message: string): SchemaProblem | undefined {
  for (const { pattern, toProblem } of SENTENCES) {
    const match = pattern.exec(message);
    if (match) {
      return toProblem(match.slice(1));
    }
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

/** Quotes a single name, or writes `one of` before a list of several. */
function oneOrOneOf(names: readonly string[]): string {
  return names.length === 1 ? quoteNames(names) : `one of ${quoteNames(names)}`;
}

/** Names the element or the attribute whose value is wrong. */
function nameOwner({ element, attribute }: ValueOwner): string {
  return attribute === undefined
    ? quoteName(element)
    : `the attribute ${quoteName(attribute)} of ${quoteName(element)}`;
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

/** Gives a length in characters, as in `1 character` or `4 characters`. */
function characterCount(length: number): string {
  return length === 1 ? '1 character' : `${length} characters`;
}

/** Builds the hint for a length problem. */
function lengthHint(
  value: string,
  { facet, bound }: Extract<SchemaProblem, { kind: 'length' }>,
): string {
  switch (facet) {
    case 'length':
      return `Change ${value} to exactly ${characterCount(bound)}.`;
    case 'minLength':
      return `Lengthen ${value} to at least ${characterCount(bound)}.`;
    case 'maxLength':
      return `Shorten ${value} to at most ${characterCount(bound)}.`;
  }
}

/** Builds the hint for a value that is not valid for its type. */
function wrongTypeHint(
  value: string,
  { owner, type, hasSurroundingWhitespace }: Extract<SchemaProblem, { kind: 'wrong-type' }>,
): string {
  // The hint covers both causes of the sentence: an invalid value, or a valid value with
  // whitespace around it.
  const withoutSpace = hasSurroundingWhitespace ? ' without whitespace around it' : '';
  if (type !== undefined) {
    return `Change ${value} to a valid '${type}'${withoutSpace}.`;
  }
  const declaration = owner.attribute === undefined ? 'element' : 'attribute';
  return `Change ${value} to a valid value of its type${withoutSpace}. The XSD declares the type inside the ${declaration}, so the type has no name.`;
}

/** Builds the hint for a recognised problem. The hint is never an empty string. */
export function hintFor(problem: SchemaProblem): string {
  if ('owner' in problem) {
    const value = `the value of ${nameOwner(problem.owner)}`;
    switch (problem.kind) {
      case 'enumeration':
        return `Change ${value} to ${oneOrOneOf(problem.allowed)}.`;
      case 'pattern':
        return `Change ${value} to match the pattern '${problem.pattern}'.`;
      case 'length':
        return lengthHint(value, problem);
      case 'range': {
        const limit = problem.facet === 'maxInclusive' ? 'at most' : 'at least';
        return `Change ${value} to ${limit} ${problem.bound}.`;
      }
      case 'wrong-type':
        return wrongTypeHint(value, problem);
    }
  }
  const element = quoteName(problem.element);
  switch (problem.kind) {
    case 'missing-attribute':
      return `Add the attribute ${quoteName(problem.attribute)} to ${element}.`;
    case 'attribute-not-allowed':
      return `Remove the attribute ${quoteName(problem.attribute)} from ${element}.`;
    case 'unexpected-element':
      return `Remove ${element} or move it. ${allowedAtPosition(problem.allowed)}`;
    case 'missing-child':
      return `Add ${oneOrOneOf(problem.allowed)} inside ${element}.`;
    case 'text-not-allowed':
      return `Remove the text inside ${element}. It may contain only elements.`;
    case 'elements-not-allowed':
      return `Remove the elements inside ${element}. It may contain only text.`;
  }
}
