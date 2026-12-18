import { expect, test } from 'vitest';
import { lint, type Diagnostic, type LintDocument } from '../src/index';
import { fixture } from './fixtures';

function encode(...lines: string[]): Uint8Array {
  return new TextEncoder().encode(lines.join('\n'));
}

/** A JourneyProfile with references to SP-1 version 01, SP-2 version 2.1 and SP-3 version 1. */
async function journeyProfile(): Promise<LintDocument> {
  return { key: 'jp.xml', content: await fixture('journey-profile-valid.xml') };
}

/** SegmentProfile SP-1 with major version 1 and SP-2 with major version 2 and minor version 0. */
async function segmentProfiles(): Promise<LintDocument[]> {
  return [
    { key: 'sp-1.xml', content: await fixture('segment-profile-valid.xml') },
    { key: 'sp-2.xml', content: await fixture('segment-profile-version-2.xml') },
  ];
}

/** Returns a function that keeps the diagnostics of one rule id. */
function ofRule<RuleId extends Diagnostic['ruleId']>(ruleId: RuleId) {
  return (diagnostics: Diagnostic[]) =>
    diagnostics.filter(
      (diagnostic): diagnostic is Extract<Diagnostic, { ruleId: RuleId }> =>
        diagnostic.ruleId === ruleId,
    );
}

const referenceMatch = ofRule('segment-profile-reference-match');
const versionInteger = ofRule('version-integer');
const referenced = ofRule('segment-profile-referenced');
const journeyProfilePresent = ofRule('journey-profile-present');
const constraintsMatch = ofRule('timing-point-constraints-match');
const timingPointIdUnique = ofRule('timing-point-id-unique');
const physicalSignalIdUnique = ofRule('physical-signal-id-unique');

function timingPointConstraints(timingPointId: string): string[] {
  return [
    '        <TimingPointConstraints>',
    `          <TimingPointReference><TP_ID_Reference TP_ID="${timingPointId}"/></TimingPointReference>`,
    '        </TimingPointConstraints>',
  ];
}

/**
 * A reply message whose JourneyProfile references SP_A, SP_B and a SegmentProfile that the message
 * does not have. SP_A and SP_B share the TP_ID `TP_1` and the physical signal id `S_1`, and SP_A
 * has both twice.
 */
const pointsReply = encode(
  '<SFERA_G2B_ReplyMessage>',
  '  <G2B_ReplyPayload>',
  '    <JourneyProfile>',
  '      <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1">',
  ...timingPointConstraints('TP_1'),
  ...timingPointConstraints('TP_B'),
  ...timingPointConstraints('TP_1'),
  '      </SegmentProfileReference>',
  '      <SegmentProfileReference SP_ID="SP_B" SP_VersionMajor="1">',
  ...timingPointConstraints('TP_1'),
  '      </SegmentProfileReference>',
  '      <SegmentProfileReference SP_ID="SP_MISSING" SP_VersionMajor="1">',
  ...timingPointConstraints('TP_X'),
  ...timingPointConstraints('TP_X'),
  '      </SegmentProfileReference>',
  '    </JourneyProfile>',
  '    <SegmentProfile SP_ID="SP_A" SP_VersionMajor="1">',
  '      <SP_Points>',
  '        <TimingPoint TP_ID="TP_1" location="0"/>',
  '        <TimingPoint TP_ID="TP_1" location="10"/>',
  '        <Signal><Signal_ID signal_ID_Physical="S_1" location="5"/></Signal>',
  '        <Signal><Signal_ID signal_ID_Physical="S_1" location="6"/></Signal>',
  '      </SP_Points>',
  '    </SegmentProfile>',
  '    <SegmentProfile SP_ID="SP_B" SP_VersionMajor="1">',
  '      <SP_Points>',
  '        <TimingPoint TP_ID="TP_1" location="0"/>',
  '        <TimingPoint TP_ID="TP_B" location="10"/>',
  '        <Signal><Signal_ID signal_ID_Physical="S_1" location="5"/></Signal>',
  '      </SP_Points>',
  '    </SegmentProfile>',
  '  </G2B_ReplyPayload>',
  '</SFERA_G2B_ReplyMessage>',
);
const pointsPayload = '/SFERA_G2B_ReplyMessage/G2B_ReplyPayload';

test('a valid Journey file set whose references all match gives no diagnostic', async () => {
  const content = encode(
    '<JourneyProfile>',
    '  <TrainIdentification>',
    '    <OTN_ID>',
    '      <teltsi_Company>9999</teltsi_Company>',
    '      <teltsi_OperationalTrainNumber>1234</teltsi_OperationalTrainNumber>',
    '      <teltsi_StartDate>2026-01-01</teltsi_StartDate>',
    '    </OTN_ID>',
    '  </TrainIdentification>',
    '  <SegmentProfileReference SP_ID="SP-2" SP_VersionMajor="2" SP_VersionMinor="0">',
    '    <SP_Zone>',
    '      <IM_ID>ZZ99</IM_ID>',
    '    </SP_Zone>',
    '  </SegmentProfileReference>',
    '</JourneyProfile>',
  );

  const diagnostics = await lint([
    { key: 'jp.xml', content },
    { key: 'sp-2.xml', content: await fixture('segment-profile-version-2.xml') },
  ]);

  expect(diagnostics).toEqual([]);
});

test('each reference that matches no SegmentProfile gives one diagnostic at its line and path', async () => {
  // SP-1 matches because "01" equals "1", although the reference names another SP_Zone. SP-2
  // exists only in another version, and SP-3 does not exist.
  const diagnostics = await lint([await journeyProfile(), ...(await segmentProfiles())]);

  expect(referenceMatch(diagnostics)).toEqual([
    {
      key: 'jp.xml',
      ruleId: 'segment-profile-reference-match',
      severity: 'error',
      message:
        "The SegmentProfileReference to 'SP-2' with major version 2 and minor version 1 matches no SegmentProfile in the Journey. The Journey has 'SP-2' with major version 2 and minor version 0.",
      line: 15,
      path: '/JourneyProfile/SegmentProfileReference[2]',
      hint: "Change SP_VersionMajor and SP_VersionMinor of the reference to a version the Journey has, or add the SegmentProfile 'SP-2' with major version 2 and minor version 1.",
    },
    {
      key: 'jp.xml',
      ruleId: 'segment-profile-reference-match',
      severity: 'error',
      message:
        "The SegmentProfileReference to 'SP-3' with major version 1 and no minor version matches no SegmentProfile in the Journey.",
      line: 20,
      path: '/JourneyProfile/SegmentProfileReference[3]',
      hint: "Add the SegmentProfile 'SP-3' with major version 1 and no minor version to the Journey, or correct SP_ID, SP_VersionMajor or SP_VersionMinor of the reference.",
    },
  ]);
});

test('a SegmentProfile document with a schema diagnostic still resolves a reference', async () => {
  const diagnostics = await lint([
    await journeyProfile(),
    { key: 'sp-1.xml', content: await fixture('segment-profile-missing-attribute.xml') },
  ]);

  expect(diagnostics.map(({ ruleId, key }) => [ruleId, key])).toContainEqual([
    'schema-validation',
    'sp-1.xml',
  ]);
  expect(referenceMatch(diagnostics).map(({ message }) => message)).not.toContainEqual(
    expect.stringContaining("'SP-1'"),
  );
});

test('a reference without a minor version does not match a SegmentProfile with minor version 0', async () => {
  const content = encode(
    '<G2B_EventPayload>',
    '  <JourneyProfile>',
    '    <SegmentProfileReference SP_ID="SP-2" SP_VersionMajor="2"/>',
    '  </JourneyProfile>',
    '</G2B_EventPayload>',
  );

  const diagnostics = await lint([{ key: 'event.xml', content }, ...(await segmentProfiles())]);

  expect(referenceMatch(diagnostics).map(({ key, path }) => [key, path])).toEqual([
    ['event.xml', '/G2B_EventPayload/JourneyProfile/SegmentProfileReference'],
  ]);
});

test('a reply message with two JourneyProfiles gives diagnostics for the references of both, and its own SegmentProfiles count', async () => {
  const content = encode(
    '<SFERA_G2B_ReplyMessage>',
    '  <G2B_ReplyPayload>',
    '    <JourneyProfile>',
    '      <SegmentProfileReference SP_ID="SP-9" SP_VersionMajor="1"/>',
    '      <SegmentProfileReference SP_ID="SP-8" SP_VersionMajor="1"/>',
    '    </JourneyProfile>',
    '    <JourneyProfile>',
    '      <SegmentProfileReference SP_ID="SP-7" SP_VersionMajor="1"/>',
    '    </JourneyProfile>',
    '    <SegmentProfile SP_ID="SP-8" SP_VersionMajor="1"/>',
    '  </G2B_ReplyPayload>',
    '</SFERA_G2B_ReplyMessage>',
  );

  const diagnostics = await lint([{ key: 'reply.xml', content }]);

  const payload = '/SFERA_G2B_ReplyMessage/G2B_ReplyPayload';
  expect(referenceMatch(diagnostics).map(({ line, path }) => [line, path])).toEqual([
    [4, `${payload}/JourneyProfile[1]/SegmentProfileReference[1]`],
    [8, `${payload}/JourneyProfile[2]/SegmentProfileReference`],
  ]);
});

test('a Journey file set without a JourneyProfile gives no segment-profile-reference-match diagnostic', async () => {
  expect(referenceMatch(await lint(await segmentProfiles()))).toEqual([]);
});

test('a document that is not well-formed or has no AcceptedRoot adds nothing to the Journey file set', async () => {
  const diagnostics = await lint([
    await journeyProfile(),
    { key: 'broken.xml', content: encode('<SegmentProfile SP_ID="SP-3" SP_VersionMajor="1">') },
    {
      key: 'payload.xml',
      content: encode(
        '<G2B_ReplyPayload><SegmentProfile SP_ID="SP-3" SP_VersionMajor="1"/></G2B_ReplyPayload>',
      ),
    },
  ]);

  expect(referenceMatch(diagnostics).map(({ message }) => message)).toContainEqual(
    expect.stringContaining("'SP-3'"),
  );
});

test('each of the eight version attributes that is not an integer gives one diagnostic at the line and path of its element', async () => {
  const content = encode(
    '<SFERA_G2B_ReplyMessage>',
    '  <G2B_ReplyPayload>',
    '    <JourneyProfile>',
    '      <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="2.1" SP_VersionMinor="-1">',
    '        <TrainCharacteristicsRef TC_ID="TC_A" TC_VersionMajor="+1" TC_VersionMinor=" 1"/>',
    '      </SegmentProfileReference>',
    '    </JourneyProfile>',
    '    <SegmentProfile SP_ID="SP_A" SP_VersionMajor="a" SP_VersionMinor="1 "/>',
    '    <TrainCharacteristics TC_ID="TC_A" TC_VersionMajor="x1" TC_VersionMinor="1.0"/>',
    '  </G2B_ReplyPayload>',
    '</SFERA_G2B_ReplyMessage>',
  );

  const diagnostics = await lint([{ key: 'reply.xml', content }]);

  const payload = '/SFERA_G2B_ReplyMessage/G2B_ReplyPayload';
  const reference = `${payload}/JourneyProfile/SegmentProfileReference`;
  expect(
    versionInteger(diagnostics).map(({ key, line, path, message, hint }) => ({
      key,
      line,
      path,
      message,
      hint,
    })),
  ).toEqual([
    {
      key: 'reply.xml',
      line: 8,
      path: `${payload}/SegmentProfile`,
      message: "SP_VersionMajor 'a' of SegmentProfile 'SP_A' is not an integer.",
      hint: 'Write SP_VersionMajor as digits only, such as 2.',
    },
    {
      key: 'reply.xml',
      line: 8,
      path: `${payload}/SegmentProfile`,
      message: "SP_VersionMinor '1 ' of SegmentProfile 'SP_A' is not an integer.",
      hint: 'Write SP_VersionMinor as digits only, such as 2.',
    },
    {
      key: 'reply.xml',
      line: 4,
      path: reference,
      message: "SP_VersionMajor '2.1' of the SegmentProfileReference to 'SP_A' is not an integer.",
      hint: 'Write SP_VersionMajor as digits only, such as 2.',
    },
    {
      key: 'reply.xml',
      line: 4,
      path: reference,
      message: "SP_VersionMinor '-1' of the SegmentProfileReference to 'SP_A' is not an integer.",
      hint: 'Write SP_VersionMinor as digits only, such as 2.',
    },
    {
      key: 'reply.xml',
      line: 9,
      path: `${payload}/TrainCharacteristics`,
      message: "TC_VersionMajor 'x1' of TrainCharacteristics 'TC_A' is not an integer.",
      hint: 'Write TC_VersionMajor as digits only, such as 2.',
    },
    {
      key: 'reply.xml',
      line: 9,
      path: `${payload}/TrainCharacteristics`,
      message: "TC_VersionMinor '1.0' of TrainCharacteristics 'TC_A' is not an integer.",
      hint: 'Write TC_VersionMinor as digits only, such as 2.',
    },
    {
      key: 'reply.xml',
      line: 5,
      path: `${reference}/TrainCharacteristicsRef`,
      message: "TC_VersionMajor '+1' of the TrainCharacteristicsRef to 'TC_A' is not an integer.",
      hint: 'Write TC_VersionMajor as digits only, such as 2.',
    },
    {
      key: 'reply.xml',
      line: 5,
      path: `${reference}/TrainCharacteristicsRef`,
      message: "TC_VersionMinor ' 1' of the TrainCharacteristicsRef to 'TC_A' is not an integer.",
      hint: 'Write TC_VersionMinor as digits only, such as 2.',
    },
  ]);
});

test('a SegmentProfile that the Journey file set references only in another version gives a warning on the SegmentProfile, next to the error on the reference', async () => {
  // SP-1 counts as referenced, because "01" equals "1" and SP_Zone is not part of the match.
  const diagnostics = await lint([await journeyProfile(), ...(await segmentProfiles())]);

  expect(diagnostics.map(({ ruleId, key }) => [ruleId, key])).toEqual([
    ['segment-profile-reference-match', 'jp.xml'],
    ['segment-profile-reference-match', 'jp.xml'],
    ['segment-profile-referenced', 'sp-2.xml'],
  ]);
  expect(referenced(diagnostics)).toEqual([
    {
      key: 'sp-2.xml',
      ruleId: 'segment-profile-referenced',
      severity: 'warning',
      message:
        "No SegmentProfileReference in the Journey matches the SegmentProfile 'SP-2' with major version 2 and minor version 0. The Journey references 'SP-2' with major version 2 and minor version 1.",
      line: 2,
      path: '/SegmentProfile',
      hint: 'Change SP_VersionMajor and SP_VersionMinor of the SegmentProfile or of the reference so that they match, or remove the SegmentProfile from the Journey.',
    },
  ]);
});

test('a SegmentProfile document with a schema diagnostic still gets the warning when no reference matches it', async () => {
  const diagnostics = await lint([
    { key: 'jp.xml', content: encode('<JourneyProfile/>') },
    { key: 'sp-1.xml', content: await fixture('segment-profile-missing-attribute.xml') },
  ]);

  expect(diagnostics.map(({ ruleId, key }) => [ruleId, key])).toContainEqual([
    'schema-validation',
    'sp-1.xml',
  ]);
  expect(referenced(diagnostics)).toEqual([
    {
      key: 'sp-1.xml',
      ruleId: 'segment-profile-referenced',
      severity: 'warning',
      message:
        "No SegmentProfileReference in the Journey matches the SegmentProfile 'SP-1' with major version 1 and no minor version.",
      line: 2,
      path: '/SegmentProfile',
      hint: "Add a SegmentProfileReference to 'SP-1' with major version 1 and no minor version to a JourneyProfile, or remove the SegmentProfile from the Journey.",
    },
  ]);
});

test('in a reply message, references from every JourneyProfile and from an AlternativeItinerary count, and a SegmentProfile gets the warning at its own element', async () => {
  const content = encode(
    '<SFERA_G2B_ReplyMessage>',
    '  <G2B_ReplyPayload>',
    '    <JourneyProfile>',
    '      <AlternativeItinerary name="detour">',
    '        <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1"/>',
    '      </AlternativeItinerary>',
    '    </JourneyProfile>',
    '    <JourneyProfile>',
    '      <SegmentProfileReference SP_ID="SP_B" SP_VersionMajor="1"/>',
    '    </JourneyProfile>',
    '    <SegmentProfile SP_ID="SP_A" SP_VersionMajor="1"/>',
    '    <SegmentProfile SP_ID="SP_B" SP_VersionMajor="1"/>',
    '    <SegmentProfile SP_ID="SP_C" SP_VersionMajor="1"/>',
    '  </G2B_ReplyPayload>',
    '</SFERA_G2B_ReplyMessage>',
  );

  const diagnostics = await lint([{ key: 'reply.xml', content }]);

  expect(referenced(diagnostics).map(({ key, line, path }) => [key, line, path])).toEqual([
    ['reply.xml', 13, '/SFERA_G2B_ReplyMessage/G2B_ReplyPayload/SegmentProfile[3]'],
  ]);
});

test('a SegmentProfile with minor version 0 counts as unreferenced when the only reference to its id has no minor version', async () => {
  const diagnostics = await lint([
    {
      key: 'jp.xml',
      content: encode(
        '<JourneyProfile>',
        '  <SegmentProfileReference SP_ID="SP-2" SP_VersionMajor="2"/>',
        '</JourneyProfile>',
      ),
    },
    { key: 'sp-2.xml', content: await fixture('segment-profile-version-2.xml') },
  ]);

  expect(referenced(diagnostics).map(({ key }) => key)).toEqual(['sp-2.xml']);
});

test('two SegmentProfiles with the same id and versions and one matching reference give no warning', async () => {
  const content = await fixture('segment-profile-valid.xml');

  const diagnostics = await lint([
    {
      key: 'jp.xml',
      content: encode(
        '<JourneyProfile>',
        '  <SegmentProfileReference SP_ID="SP-1" SP_VersionMajor="1"/>',
        '</JourneyProfile>',
      ),
    },
    { key: 'sp-1.xml', content },
    { key: 'sp-1-copy.xml', content },
  ]);

  expect(referenced(diagnostics)).toEqual([]);
});

test('a Journey file set without a JourneyProfile gives one warning about the Journey file set and one warning per SegmentProfile', async () => {
  const diagnostics = await lint(await segmentProfiles());

  expect(journeyProfilePresent(diagnostics)).toEqual([
    {
      key: null,
      ruleId: 'journey-profile-present',
      severity: 'warning',
      message: 'The Journey has no JourneyProfile.',
      hint: 'Add a JourneyProfile that references the SegmentProfiles of the Journey.',
    },
  ]);
  expect(referenced(diagnostics).map(({ key }) => key)).toEqual(['sp-1.xml', 'sp-2.xml']);
});

test('a JourneyProfile without SegmentProfileReferences gives no warning about the Journey file set, and each SegmentProfile gets a warning', async () => {
  const diagnostics = await lint([
    { key: 'jp.xml', content: encode('<JourneyProfile/>') },
    ...(await segmentProfiles()),
  ]);

  expect(journeyProfilePresent(diagnostics)).toEqual([]);
  expect(referenced(diagnostics).map(({ key }) => key)).toEqual(['sp-1.xml', 'sp-2.xml']);
});

test('a TimingPointConstraints on a TP_ID that its SegmentProfile lacks or that the reference already constrains gives an error, and the constraints of an UnresolvedReference give none', async () => {
  const diagnostics = await lint([{ key: 'reply.xml', content: pointsReply }]);

  // TP_B is a TimingPoint of SP_B only. The reference to SP_MISSING gets its error from
  // `segment-profile-reference-match`.
  const reference = `${pointsPayload}/JourneyProfile/SegmentProfileReference[1]`;
  expect(referenceMatch(diagnostics).map(({ line }) => line)).toEqual([20]);
  expect(constraintsMatch(diagnostics)).toEqual([
    {
      key: 'reply.xml',
      ruleId: 'timing-point-constraints-match',
      severity: 'error',
      message:
        "The TimingPointConstraints refers to TP_ID 'TP_B', which no TimingPoint of SegmentProfile 'SP_A' has.",
      line: 8,
      path: `${reference}/TimingPointConstraints[2]`,
      hint: "Correct the TP_ID of the TP_ID_Reference, or add a TimingPoint with TP_ID 'TP_B' to SegmentProfile 'SP_A'.",
    },
    {
      key: 'reply.xml',
      ruleId: 'timing-point-constraints-match',
      severity: 'error',
      message:
        "The SegmentProfileReference to 'SP_A' constrains TP_ID 'TP_1' more than once. The first TimingPointConstraints is on line 5.",
      line: 11,
      path: `${reference}/TimingPointConstraints[3]`,
      hint: 'Remove this TimingPointConstraints, or model the second pass of the train in its own SegmentProfile with its own SegmentProfileReference.',
    },
  ]);
});

test('a second TimingPoint with the same TP_ID in one SegmentProfile gives an error, and the same TP_ID in another SegmentProfile gives none', async () => {
  const diagnostics = await lint([{ key: 'reply.xml', content: pointsReply }]);

  expect(timingPointIdUnique(diagnostics)).toEqual([
    {
      key: 'reply.xml',
      ruleId: 'timing-point-id-unique',
      severity: 'error',
      message:
        "TP_ID 'TP_1' is on more than one TimingPoint of SegmentProfile 'SP_A'. The first one is on line 31.",
      line: 32,
      path: `${pointsPayload}/SegmentProfile[1]/SP_Points/TimingPoint[2]`,
      hint: "Give the TimingPoint a TP_ID that no other TimingPoint of SegmentProfile 'SP_A' has.",
    },
  ]);
});

test('a second Signal with the same signal_ID_Physical in one SegmentProfile gives an error, and the same id in another SegmentProfile gives none', async () => {
  const diagnostics = await lint([{ key: 'reply.xml', content: pointsReply }]);

  expect(physicalSignalIdUnique(diagnostics)).toEqual([
    {
      key: 'reply.xml',
      ruleId: 'physical-signal-id-unique',
      severity: 'error',
      message:
        "signal_ID_Physical 'S_1' is on more than one Signal of SegmentProfile 'SP_A'. The first one is on line 33.",
      line: 34,
      path: `${pointsPayload}/SegmentProfile[1]/SP_Points/Signal[2]`,
      hint: "Give the Signal a signal_ID_Physical that no other Signal of SegmentProfile 'SP_A' has.",
    },
  ]);
});
