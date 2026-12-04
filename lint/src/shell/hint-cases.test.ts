// The engine writes the messages and the checks classify them. These tests join the two without
// the accepted-root check, because some fixtures have a root that lint does not accept.
import { expect, test } from 'vitest';
import { fixture, SCHEMA_HINT_CASES, WELL_FORMEDNESS_HINT_CASES } from '../../test';
import { checkSchemaValidation } from '../check/schema-validation';
import { checkWellFormedness } from '../check/well-formedness';
import { runEngine } from '../engine';

test.each(SCHEMA_HINT_CASES)(
  '$name gives the message and the hint of the case table',
  async (hintCase) => {
    const result = runEngine(await fixture(hintCase.fixture));
    if (!result.wellFormed) {
      expect.fail('The fixture of a schema case must be well-formed.');
    }

    const diagnostics = checkSchemaValidation('case.xml', result.findings);

    expect(diagnostics.map(({ message, hint }) => ({ message, hint }))).toEqual([
      { message: hintCase.message, hint: hintCase.hint },
    ]);
  },
);

test.each(WELL_FORMEDNESS_HINT_CASES)(
  '$name gives the message and the hint of the case table',
  async (hintCase) => {
    const result = runEngine(await fixture(hintCase.fixture));
    if (result.wellFormed) {
      expect.fail('The fixture of a well-formedness case must not be well-formed.');
    }

    const diagnostics = checkWellFormedness('case.xml', result.findings);

    // The follow-on messages name no cause, so their diagnostics have no hint.
    expect(diagnostics.map(({ message, hint }) => ({ message, hint }))).toEqual([
      { message: hintCase.message, hint: hintCase.hint },
      ...(hintCase.followOns ?? []).map((message) => ({ message, hint: undefined })),
    ]);
  },
);
