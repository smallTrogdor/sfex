import { expect, test } from 'vitest';
import type { RootElement } from '../../model';
import { checkAcceptedRoot } from './accepted-root';

function root(name: string, namespace = ''): RootElement {
  return { name, namespace, line: 3, path: `/${name}` };
}

test.each([
  'JourneyProfile',
  'SegmentProfile',
  'TrainCharacteristics',
  'RelatedTrainInformation',
  'G2B_EventPayload',
  'SFERA_G2B_ReplyMessage',
  'SFERA_G2B_EventMessage',
])('%s is an accepted root', (name) => {
  expect(checkAcceptedRoot('a.xml', root(name))).toEqual([]);
});

test.each([
  ['a name in another case', 'segmentProfile'],
  ['a name that only starts with an accepted name', 'SegmentProfileReference'],
  ['a name with whitespace around it', ' SegmentProfile'],
  ['the empty name', ''],
  ['a board-to-ground event message', 'SFERA_B2G_EventMessage'],
  ['a board-to-ground reply message', 'SFERA_B2G_ReplyMessage'],
  ['a board-to-ground request message', 'SFERA_B2G_RequestMessage'],
  ['a ground-to-board request message', 'SFERA_G2B_RequestMessage'],
  ['a Digital Instructions message', 'SFERA_B2G_DI_EventMessage'],
  ['a Free-Text Communication message', 'SFERA_G2B_FTC_EventMessage'],
])('%s is not an accepted root', (_, name) => {
  expect(checkAcceptedRoot('a.xml', root(name)).map(({ ruleId }) => ruleId)).toEqual([
    'accepted-root',
  ]);
});

test('a root that is not accepted gives one diagnostic on the line of the root', () => {
  expect(checkAcceptedRoot('a.xml', root('TimingPoint'))).toEqual([
    {
      key: 'a.xml',
      ruleId: 'accepted-root',
      severity: 'error',
      message: "The root element 'TimingPoint' is not an accepted root.",
      line: 3,
      hint: expect.stringContaining("'SegmentProfile'") as unknown as string,
    },
  ]);
});

test('an accepted name in a namespace is not an accepted root and the message names the namespace', () => {
  const [diagnostic] = checkAcceptedRoot('a.xml', root('SegmentProfile', 'urn:example:other'));

  expect(diagnostic?.message).toBe(
    "The root element 'SegmentProfile' in the namespace 'urn:example:other' is not an accepted root.",
  );
});

test('every root that is not accepted gets the same hint, which names all seven accepted roots', () => {
  const [first] = checkAcceptedRoot('a.xml', root('TimingPoint'));
  const [second] = checkAcceptedRoot('b.xml', root('Timetable', 'urn:example:other'));

  expect(first?.hint).toBe(second?.hint);
  expect(first?.hint?.match(/'[A-Za-z0-9_]+'/g)).toHaveLength(7);
  expect(first?.hint).toContain('An accepted root has no namespace.');
});
