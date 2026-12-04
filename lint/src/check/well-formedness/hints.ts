/**
 * Hints for well-formedness diagnostics. The classifier recognises the kind of problem in one
 * message of the engine and finds the names in its text. `wellFormednessHintFor` builds the hint
 * from those parts alone.
 *
 * The engine does not expose its numeric error code, so the classifier matches the engine's
 * English text (ADR 0001). The case table in `test/well-formedness-hint-cases.ts` holds every
 * matched sentence, and a test fails when the engine changes one of them.
 */

/** A kind of problem that the classifier recognises, with the parts found in the message. */
export type WellFormednessProblem =
  | {
      readonly kind: 'tag-mismatch';
      /** The element that is open. */
      readonly open: string;
      /** The line of its start tag, as the engine writes it. */
      readonly openLine: string;
      /** The name in the end tag. */
      readonly end: string;
    }
  | { readonly kind: 'empty-document' }
  | {
      readonly kind: 'document-ends-early';
      /** The innermost element that is still open. */
      readonly open: string;
      /** The line of its start tag, as the engine writes it. */
      readonly openLine: string;
    }
  | { readonly kind: 'content-after-root' }
  | {
      readonly kind: 'unescaped-character';
      /**
       * Which of the three sentences the engine writes. Each one has its own hint, because each
       * one has different causes.
       */
      readonly variant:
        'ampersand-without-name' | 'ampersand-without-semicolon' | 'less-than-in-text';
    }
  | { readonly kind: 'attribute-without-quotes' }
  | { readonly kind: 'attribute-without-closing-quote' }
  | { readonly kind: 'attribute-without-value'; readonly attribute: string }
  | { readonly kind: 'attribute-redefined'; readonly attribute: string }
  | { readonly kind: 'less-than-in-attribute' }
  | { readonly kind: 'xml-declaration-not-at-start' }
  | { readonly kind: 'undefined-entity'; readonly entity: string }
  | {
      readonly kind: 'undefined-prefix';
      readonly prefix: string;
      readonly element: string;
      /** The attribute with the prefix, or `undefined` when the element has it. */
      readonly attribute: string | undefined;
    }
  | { readonly kind: 'not-xml' };

/** One sentence that the classifier matches, and how to turn the groups of a match into a problem. */
interface Sentence {
  readonly pattern: RegExp;
  readonly toProblem: (groups: readonly (string | undefined)[]) => WellFormednessProblem;
}

/**
 * Pairs a pattern with a function that takes its groups. The parameter types of `toProblem` say
 * which groups the pattern always fills. The pattern and those types must agree, which the case
 * table checks.
 */
function sentence<Groups extends (string | undefined)[]>(
  pattern: RegExp,
  toProblem: (...groups: Groups) => WellFormednessProblem,
): Sentence {
  return { pattern, toProblem: (groups) => toProblem(...(groups as Groups)) };
}

const SENTENCES: readonly Sentence[] = [
  sentence(
    /^Opening and ending tag mismatch: (\S+) line (\d+) and (\S+)$/,
    (open: string, openLine: string, end: string) => ({
      kind: 'tag-mismatch',
      open,
      openLine,
      end,
    }),
  ),
  sentence(/^Document is empty$/, () => ({ kind: 'empty-document' })),
  sentence(/^Premature end of data in tag (\S+) line (\d+)$/, (open: string, openLine: string) => ({
    kind: 'document-ends-early',
    open,
    openLine,
  })),
  sentence(/^Extra content at the end of the document$/, () => ({ kind: 'content-after-root' })),
  // The engine writes this sentence for an `&` with no name after it, in text or in an attribute
  // value.
  sentence(/^xmlParseEntityRef: no name$/, () => ({
    kind: 'unescaped-character',
    variant: 'ampersand-without-name',
  })),
  // The engine writes this sentence for an `&` with a name and no `;` after it, in text or in an
  // attribute value.
  sentence(/^EntityRef: expecting ';'$/, () => ({
    kind: 'unescaped-character',
    variant: 'ampersand-without-semicolon',
  })),
  sentence(/^StartTag: invalid element name$/, () => ({
    kind: 'unescaped-character',
    variant: 'less-than-in-text',
  })),
  sentence(/^AttValue: " or ' expected$/, () => ({ kind: 'attribute-without-quotes' })),
  // The engine writes a single quote whichever quote opened the value.
  sentence(/^AttValue: ' expected$/, () => ({ kind: 'attribute-without-closing-quote' })),
  sentence(/^Specification mandates value for attribute (\S+)$/, (attribute: string) => ({
    kind: 'attribute-without-value',
    attribute,
  })),
  sentence(/^Attribute (\S+) redefined$/, (attribute: string) => ({
    kind: 'attribute-redefined',
    attribute,
  })),
  sentence(/^Unescaped '<' not allowed in attributes values$/, () => ({
    kind: 'less-than-in-attribute',
  })),
  sentence(/^XML declaration allowed only at the start of the document$/, () => ({
    kind: 'xml-declaration-not-at-start',
  })),
  sentence(/^Entity '([^']+)' not defined$/, (entity: string) => ({
    kind: 'undefined-entity',
    entity,
  })),
  sentence(
    /^Namespace prefix (\S+) (?:for (\S+) )?on (\S+) is not defined$/,
    (prefix: string, attribute: string | undefined, element: string) => ({
      kind: 'undefined-prefix',
      prefix,
      element,
      attribute,
    }),
  ),
  sentence(/^Start tag expected, '<' not found$/, () => ({ kind: 'not-xml' })),
];

/**
 * Recognises the kind of problem in one message of the well-formedness check. Returns `undefined`
 * when the message matches no kind.
 */
export function classifyWellFormednessMessage(message: string): WellFormednessProblem | undefined {
  for (const { pattern, toProblem } of SENTENCES) {
    const match = pattern.exec(message);
    if (match) {
      return toProblem(match.slice(1));
    }
  }
  return undefined;
}

/** The hint for each sentence about an unescaped character. A hint names every cause of its sentence. */
const UNESCAPED_CHARACTER_HINTS = {
  'ampersand-without-name': "Write '&' as '&amp;'.",
  // The `&` is unescaped, or a character or entity reference lacks its `;`.
  'ampersand-without-semicolon': "Write '&' as '&amp;', or end the reference with ';'.",
  // The `<` is unescaped, or the name of an element is not valid.
  'less-than-in-text': "Write '<' in text as '&lt;', or correct the element name.",
} as const;

/** Builds the hint for a recognised problem. The hint is never an empty string. */
export function wellFormednessHintFor(problem: WellFormednessProblem): string {
  switch (problem.kind) {
    case 'tag-mismatch':
      return `Change the end tag '${problem.end}' to '${problem.open}', or close '${problem.open}', opened in line ${problem.openLine}, before it.`;
    case 'empty-document':
      return 'Add a root element.';
    case 'document-ends-early':
      return `Add the end tag for '${problem.open}', opened in line ${problem.openLine}.`;
    case 'content-after-root':
      return 'Remove everything after the end tag of the root element. A document has one root element.';
    case 'unescaped-character':
      return UNESCAPED_CHARACTER_HINTS[problem.variant];
    case 'attribute-without-quotes':
      return 'Put the attribute value in double or single quotes.';
    case 'attribute-without-closing-quote':
      return 'Add the missing closing quote to the attribute value.';
    case 'attribute-without-value':
      return `Give the attribute '${problem.attribute}' a value in quotes, or remove it.`;
    case 'attribute-redefined':
      return `Remove one of the two attributes '${problem.attribute}'. An element has each attribute at most once.`;
    case 'less-than-in-attribute':
      // The engine also writes this sentence at the next tag when an attribute value lacks its
      // closing quote.
      return "Write '<' in the attribute value as '&lt;', or add the missing closing quote to the attribute before it.";
    case 'xml-declaration-not-at-start':
      return "Remove everything before '<?xml', including spaces and blank lines.";
    case 'undefined-entity':
      return `Replace '&${problem.entity};' with the character itself or a numeric character reference.`;
    case 'undefined-prefix': {
      const owner =
        problem.attribute === undefined
          ? `'${problem.element}'`
          : `the attribute '${problem.attribute}' of '${problem.element}'`;
      return `Declare the prefix '${problem.prefix}' with 'xmlns:${problem.prefix}', or remove the prefix from ${owner}.`;
    }
    case 'not-xml':
      return 'Start the document with an element. Check that the file is XML.';
  }
}
