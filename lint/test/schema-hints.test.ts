import { expect, test } from 'vitest';
import { classifySchemaMessage, hintFor } from '../src/schema-hints';
import { SCHEMA_HINT_CASES } from './schema-hint-cases';

/** Passes a message to the classifier and builds the hint from its result, as lint does. */
function schemaHint(message: string): string | undefined {
  const problem = classifySchemaMessage(message);
  return problem === undefined ? undefined : hintFor(problem);
}

test.each(SCHEMA_HINT_CASES)('$name gives the hint of the case table', ({ message, hint }) => {
  expect(schemaHint(message)).toBe(hint);
});

test.each([
  [
    'an element',
    "Element '{urn:example:other}Remark': This element is not expected. Expected is one of ( SP_Points, SP_Areas, SP_Characteristics, SP_ContextInformation, SP_NextSP ).",
    "Remove 'Remark' in the namespace 'urn:example:other' or move it. At this position the allowed elements are 'SP_Points', 'SP_Areas', 'SP_Characteristics', 'SP_ContextInformation', 'SP_NextSP'.",
  ],
  [
    'an attribute',
    "Element 'SegmentProfile', attribute '{urn:example:other}colour': The attribute '{urn:example:other}colour' is not allowed.",
    "Remove the attribute 'colour' in the namespace 'urn:example:other' from 'SegmentProfile'.",
  ],
])('the hint for %s with a namespace in braces names the namespace', (_, message, hint) => {
  expect(schemaHint(message)).toBe(hint);
});

test('a message that matches no kind gives no problem', () => {
  expect(classifySchemaMessage("Element 'IM_ID': The element is not 'nillable'.")).toBeUndefined();
});
