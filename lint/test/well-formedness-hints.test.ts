import { expect, test } from 'vitest';
import { classifyWellFormednessMessage, wellFormednessHintFor } from '../src/well-formedness-hints';
import { WELL_FORMEDNESS_HINT_CASES } from './well-formedness-hint-cases';

/** Passes a message to the classifier and builds the hint from its result, as lint does. */
function wellFormednessHint(message: string): string | undefined {
  const problem = classifyWellFormednessMessage(message);
  return problem === undefined ? undefined : wellFormednessHintFor(problem);
}

test.each(WELL_FORMEDNESS_HINT_CASES)(
  '$name gives the hint of the case table',
  ({ message, hint }) => {
    expect(wellFormednessHint(message)).toBe(hint);
  },
);

test('the hint for an attribute with a prefix that is given twice names the prefixed name', () => {
  expect(wellFormednessHint('Attribute o:colour redefined')).toBe(
    "Remove one of the two attributes 'o:colour'. An element has each attribute at most once.",
  );
});

test.each([
  ['a follow-on sentence', 'attributes construct error'],
  ['a follow-on sentence', "Couldn't find end of Start Tag SegmentProfile line 2"],
  ['an end tag without its closing bracket', "expected '>'"],
  ['a comment', 'Comment not terminated'],
  ['a comment', 'Double hyphen within comment: <!-- x'],
  ['a CDATA section', 'CData section not finished\n x </'],
  ['a processing instruction', 'ParsePI: PI pi never end ...'],
  ['a processing instruction', 'Invalid PI name'],
  ['a DTD declaration', "MixedContentDecl : '|' or ')*' expected"],
  ['a DTD declaration', 'Content error in the internal subset'],
  ['the encoding', 'Invalid bytes in character encoding'],
  ['the encoding', 'Unsupported encoding: bogus'],
  ['a limit', 'Excessive depth in document: 256, use XML_PARSE_HUGE option'],
])('a message on %s gives no problem: %s', (_, message) => {
  expect(classifyWellFormednessMessage(message)).toBeUndefined();
});
