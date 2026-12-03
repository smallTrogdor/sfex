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

test('the hint for a set with one value names that value', () => {
  expect(
    schemaHint(
      "Element 'SegmentProfile', attribute 'SP_Status': [facet 'enumeration'] The value 'Unknown' is not an element of the set {'Valid'}.",
    ),
  ).toBe("Change the value of the attribute 'SP_Status' of 'SegmentProfile' to 'Valid'.");
});

test('a value that contains a quote does not end the value early', () => {
  expect(
    schemaHint(
      "Element 'SegmentProfile', attribute 'SP_Status': [facet 'enumeration'] The value 'In'valid' is not an element of the set {'Valid', 'Invalid'}.",
    ),
  ).toBe(
    "Change the value of the attribute 'SP_Status' of 'SegmentProfile' to one of 'Valid', 'Invalid'.",
  );
  expect(
    schemaHint(
      "Element 'IM_ID': [facet 'pattern'] The value 'Z'Z9' is not accepted by the pattern '[0-9A-Z]{4}'.",
    ),
  ).toBe("Change the value of 'IM_ID' to match the pattern '[0-9A-Z]{4}'.");
});

test('a message that matches no kind gives no problem', () => {
  expect(classifySchemaMessage("Element 'IM_ID': The element is not 'nillable'.")).toBeUndefined();
});
