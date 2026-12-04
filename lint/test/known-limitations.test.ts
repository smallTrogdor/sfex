import { expect, test } from 'vitest';
import { lint } from '../src/index';
import { errors } from './errors';

/** Returns a valid SFERA message whose `MessageDateTime` has the given text. */
function messageWithDateTime(dateTime: string): Uint8Array {
  return new TextEncoder().encode(
    [
      '<SFERA_B2G_EventMessage>',
      '  <MessageHeader SFERA_version="3.00" message_ID="0f8fad5b-d9cb-469f-a165-70867728950e"',
      '      timestamp="2026-01-01T00:00:00Z" sourceDevice="TMS">',
      '    <MessageReference>',
      '      <MessageType>SF00</MessageType>',
      '      <MessageTypeVersion>3.00</MessageTypeVersion>',
      '      <MessageIdentifier>M-1</MessageIdentifier>',
      `      <MessageDateTime>${dateTime}</MessageDateTime>`,
      '    </MessageReference>',
      '    <Sender>0085</Sender>',
      '    <Recipient>0085</Recipient>',
      '  </MessageHeader>',
      '  <B2G_EventPayload>',
      '    <SessionTermination/>',
      '  </B2G_EventPayload>',
      '</SFERA_B2G_EventMessage>',
    ].join('\n'),
  );
}

test('the message used to pin the limitation is valid without the whitespace', async () => {
  const content = messageWithDateTime('2026-01-01T00:00:00Z');

  expect(errors(await lint([{ key: 'message.xml', content }]))).toEqual([]);
});

// This test pins a known limitation. The XSD collapses whitespace around a date-time value, so the
// value below is valid, but the engine rejects it. If this test fails, the engine has fixed the
// limitation: update the known limitations in README.md and the consequences in ADR 0001, then
// delete this test.
test('known limitation: a date-time value with whitespace around it gives a schema-validation diagnostic', async () => {
  const content = messageWithDateTime(' 2026-01-01T00:00:00Z ');

  expect(errors(await lint([{ key: 'message.xml', content }]))).toEqual([
    {
      key: 'message.xml',
      ruleId: 'schema-validation',
      severity: 'error',
      message:
        "Element 'MessageDateTime': ' 2026-01-01T00:00:00Z ' is not a valid value of the atomic type 'xs:dateTime'.",
      line: 8,
      path: '/SFERA_B2G_EventMessage/MessageHeader/MessageReference/MessageDateTime',
      hint: "Change the value of 'MessageDateTime' to a valid 'xs:dateTime' without whitespace around it.",
    },
  ]);
});
