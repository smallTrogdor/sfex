import { expect, test } from 'vitest';
import {
  acceptedRoots,
  isAcceptedRoot,
  lint,
  type AcceptedRoot,
  type Diagnostic,
} from '../src/index';

function bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

async function lintOne(content: Uint8Array): Promise<Diagnostic[]> {
  return lint([{ key: 'document.xml', content }]);
}

// Contract test. Pins the exact set and the insertion order. Any add, remove or rename of an
// accepted root fails here and forces a deliberate update of the public contract.
test('acceptedRoots exposes the accepted root names in insertion order', () => {
  expect(acceptedRoots).toEqual([
    'SFERA_B2G_EventMessage',
    'SFERA_B2G_ReplyMessage',
    'SFERA_B2G_RequestMessage',
    'SFERA_G2B_EventMessage',
    'SFERA_G2B_ReplyMessage',
    'SFERA_G2B_RequestMessage',
    'JourneyProfile',
    'SegmentProfile',
    'TrainCharacteristics',
    'G2B_EventPayload',
    'RelatedTrainInformation',
  ]);
});

// Membership tests.
test.each(acceptedRoots.map((name) => [name]))(
  'isAcceptedRoot returns true for the accepted root %s',
  (name) => {
    expect(isAcceptedRoot(name)).toBe(true);
  },
);

test.each([
  // A root that the SFERA XSD declares but that is not an accepted root.
  ['TimingPoint'],
  // A well-formed XML root that is not SFERA at all.
  ['Timetable'],
  // A name that differs only in casing from an accepted root.
  ['segmentprofile'],
  // The empty string, which no XML element has but which the predicate must still accept.
  [''],
])('isAcceptedRoot returns false for %s', (name) => {
  expect(isAcceptedRoot(name)).toBe(false);
});

test('isAcceptedRoot narrows the string type to AcceptedRoot', () => {
  const name = 'SegmentProfile' as string;
  if (isAcceptedRoot(name)) {
    const narrowed: AcceptedRoot = name;
    expect(narrowed).toBe('SegmentProfile');
  } else {
    throw new Error('isAcceptedRoot should return true for SegmentProfile.');
  }
});

// Alignment test. Locks the public contract and the accepted-root check to the same policy: a
// document with each exported root passes the check, and a root that the list does not contain
// does not.
test.each(acceptedRoots.map((name) => [name]))(
  'the accepted-root check accepts the exported root %s',
  async (name) => {
    const diagnostics = await lintOne(bytes(`<${name}/>`));

    expect(diagnostics.map(({ ruleId }) => ruleId)).not.toContain('accepted-root');
  },
);

test('the accepted-root check rejects a root that acceptedRoots does not contain', async () => {
  const diagnostics = await lintOne(bytes('<TimingPoint TP_ID="TP-1" location="0"/>'));

  expect(diagnostics.map(({ ruleId }) => ruleId)).toEqual(['accepted-root']);
});
