/**
 * The case table for hints on well-formedness diagnostics. Each case is one sentence of the engine
 * that lint matches: a fixture document that makes the engine write it, the message and the hint.
 * The test in `src/shell/hint-cases.test.ts` runs the engine on each fixture, so every case is a
 * sentence that the engine writes.
 */
export interface WellFormednessHintCase {
  /** What the fixture document gets wrong. */
  readonly name: string;
  /** A fixture in `test/fixtures`. The engine finds exactly one problem in it. */
  readonly fixture: string;
  /** The engine's first message for that problem. */
  readonly message: string;
  /**
   * The follow-on messages that the engine writes after the first one for the same problem. They
   * name no cause and give no hint.
   */
  readonly followOns?: readonly string[];
  /** The hint that lint gives for the first message. */
  readonly hint: string;
}

export const WELL_FORMEDNESS_HINT_CASES: readonly WellFormednessHintCase[] = [
  {
    name: 'an end tag that does not match the open element',
    fixture: 'segment-profile-mismatched-tag.xml',
    message: 'Opening and ending tag mismatch: IM_ID line 4 and IM_Id',
    hint: "Change the end tag 'IM_Id' to 'IM_ID', or close 'IM_ID', opened in line 4, before it.",
  },
  {
    name: 'an empty document',
    fixture: 'hints/empty.xml',
    message: 'Document is empty',
    hint: 'Add a root element.',
  },
  {
    name: 'a document that ends inside an element',
    fixture: 'hints/premature-end.xml',
    message: 'Premature end of data in tag SP_Zone line 3',
    hint: "Add the end tag for 'SP_Zone', opened in line 3.",
  },
  {
    name: 'content after the root element',
    fixture: 'hints/extra-content.xml',
    message: 'Extra content at the end of the document',
    hint: 'Remove everything after the end tag of the root element. A document has one root element.',
  },
  {
    name: 'an unescaped ampersand',
    fixture: 'hints/ampersand-without-name.xml',
    message: 'xmlParseEntityRef: no name',
    hint: "Write '&' as '&amp;'.",
  },
  {
    name: 'an ampersand followed by a name without a semicolon',
    fixture: 'hints/ampersand-without-semicolon.xml',
    message: "EntityRef: expecting ';'",
    hint: "Write '&' as '&amp;', or end the reference with ';'.",
  },
  {
    name: 'an unescaped less-than sign in text',
    fixture: 'hints/less-than-in-text.xml',
    message: 'StartTag: invalid element name',
    hint: "Write '<' in text as '&lt;', or correct the element name.",
  },
  {
    name: 'an attribute value without quotes',
    fixture: 'hints/attribute-without-quotes.xml',
    message: 'AttValue: " or \' expected',
    followOns: [
      'attributes construct error',
      "Couldn't find end of Start Tag SegmentProfile line 2",
    ],
    hint: 'Put the attribute value in double or single quotes.',
  },
  {
    name: 'an attribute value without a closing quote at the end of the document',
    fixture: 'hints/attribute-without-closing-quote.xml',
    message: "AttValue: ' expected",
    followOns: [
      'attributes construct error',
      "Couldn't find end of Start Tag SegmentProfile line 2",
    ],
    hint: 'Add the missing closing quote to the attribute value.',
  },
  {
    name: 'an attribute without a value',
    fixture: 'hints/attribute-without-value.xml',
    message: 'Specification mandates value for attribute SP_VersionMajor',
    followOns: [
      'attributes construct error',
      "Couldn't find end of Start Tag SegmentProfile line 2",
    ],
    hint: "Give the attribute 'SP_VersionMajor' a value in quotes, or remove it.",
  },
  {
    name: 'an attribute given twice',
    fixture: 'hints/attribute-redefined.xml',
    message: 'Attribute SP_ID redefined',
    hint: "Remove one of the two attributes 'SP_ID'. An element has each attribute at most once.",
  },
  {
    name: 'an unescaped less-than sign in an attribute value',
    fixture: 'hints/less-than-in-attribute.xml',
    message: "Unescaped '<' not allowed in attributes values",
    hint: "Write '<' in the attribute value as '&lt;', or add the missing closing quote to the attribute before it.",
  },
  {
    name: 'an XML declaration after a blank line',
    fixture: 'hints/xml-declaration-not-at-start.xml',
    message: 'XML declaration allowed only at the start of the document',
    hint: "Remove everything before '<?xml', including spaces and blank lines.",
  },
  {
    name: 'an entity that is not defined',
    fixture: 'hints/undefined-entity.xml',
    message: "Entity 'nbsp' not defined",
    hint: "Replace '&nbsp;' with the character itself or a numeric character reference.",
  },
  {
    name: 'an element with an undefined namespace prefix',
    fixture: 'hints/undefined-prefix-element.xml',
    message: 'Namespace prefix im on IM_ID is not defined',
    hint: "Declare the prefix 'im' with 'xmlns:im', or remove the prefix from 'IM_ID'.",
  },
  {
    name: 'an attribute with an undefined namespace prefix',
    fixture: 'hints/undefined-prefix-attribute.xml',
    message: 'Namespace prefix im for colour on SegmentProfile is not defined',
    hint: "Declare the prefix 'im' with 'xmlns:im', or remove the prefix from the attribute 'colour' of 'SegmentProfile'.",
  },
  {
    name: 'a document that is not XML',
    fixture: 'hints/not-xml.xml',
    message: "Start tag expected, '<' not found",
    hint: 'Start the document with an element. Check that the file is XML.',
  },
];
