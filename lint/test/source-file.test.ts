import { expect, test } from 'vitest';
import { importSourceFile, type SourceFileImport } from '../src/index';

function bytes(...lines: string[]): Uint8Array {
  return new TextEncoder().encode(lines.join('\n'));
}

function text(content: Uint8Array): string {
  return new TextDecoder().decode(content);
}

async function importText(fileName: string, ...lines: string[]): Promise<SourceFileImport> {
  return importSourceFile({ fileName, content: bytes(...lines) });
}

const HEADER = '  <MessageHeader SFERA_version="4.00"/>';

/** A `SFERA_G2B_ReplyMessage` with the given payload lines, shaped like the DAS sfera_mock files. */
function reply(...payload: string[]): string[] {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<SFERA_G2B_ReplyMessage xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
    HEADER,
    '  <G2B_ReplyPayload>',
    ...payload.map((line) => `    ${line}`),
    '  </G2B_ReplyPayload>',
    '</SFERA_G2B_ReplyMessage>',
  ];
}

function journeyFiles(
  result: SourceFileImport,
): { root: string; fileName: string; text: string }[] {
  return result.kind === 'yielded'
    ? result.journeyFiles.map(({ root, fileName, content }) => ({
        root,
        fileName,
        text: text(content),
      }))
    : [];
}

test('a SegmentProfile as a BareSourceFile comes back with its bytes and its file name unchanged', async () => {
  const content = bytes(
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<SegmentProfile SP_ID="SP-1" SP_VersionMajor="1" SP_Length="10"/>',
  );

  expect(await importSourceFile({ fileName: 'sp.xml', content })).toEqual({
    kind: 'yielded',
    root: 'SegmentProfile',
    journeyFiles: [{ root: 'SegmentProfile', fileName: 'sp.xml', content }],
    skippedFiles: [],
    dropped: [],
  });
});

test.each([
  ['JourneyProfile', '<JourneyProfile/>'],
  ['SegmentProfile', '<SegmentProfile/>'],
  ['TrainCharacteristics', '<TrainCharacteristics/>'],
  ['RelatedTrainInformation', '<RelatedTrainInformation/>'],
  ['G2B_EventPayload', '<G2B_EventPayload/>'],
  ['SFERA_G2B_ReplyMessage', reply('<SegmentProfile SP_ID="1" SP_VersionMajor="1"/>').join('\n')],
  [
    'SFERA_G2B_EventMessage',
    `<SFERA_G2B_EventMessage>${HEADER}<G2B_EventPayload/></SFERA_G2B_EventMessage>`,
  ],
])('the AcceptedRoot %s yields a JourneyFile', async (root, xml) => {
  const result = await importText('a.xml', xml);

  expect(result).toMatchObject({ kind: 'yielded', root });
  expect(journeyFiles(result)).toHaveLength(1);
});

test.each([
  'SFERA_B2G_EventMessage',
  'SFERA_B2G_ReplyMessage',
  'SFERA_B2G_RequestMessage',
  'SFERA_G2B_RequestMessage',
  'SFERA_G2B_DI_EventMessage',
  'SFERA_G2B_FTC_EventMessage',
])('the message %s is skipped as an unsupported root, with the version it states', async (root) => {
  expect(await importText('a.xml', `<${root}>${HEADER}</${root}>`)).toEqual({
    kind: 'skipped',
    root,
    reason: { kind: 'unsupportedRoot', root },
    sferaVersion: '4.00',
  });
});

test('an accepted name in a namespace is an unsupported root', async () => {
  expect(await importText('a.xml', '<SegmentProfile xmlns="urn:example:other"/>')).toEqual({
    kind: 'skipped',
    root: 'SegmentProfile',
    reason: { kind: 'unsupportedRoot', root: 'SegmentProfile' },
  });
});

test('a file that is not XML is skipped as not well-formed', async () => {
  const content = new Uint8Array([0, 0, 0, 1, 0x42, 0x75, 0x64, 0x31]);

  expect(await importSourceFile({ fileName: '.DS_Store', content })).toEqual({
    kind: 'skipped',
    reason: { kind: 'notWellFormed' },
  });
});

test('a reply yields its JourneyFiles in document order, each as a standalone document', async () => {
  const result = await importText(
    'reply.xml',
    ...reply(
      '<JourneyProfile JP_Version="3">',
      '  <TrainIdentification><OTN_ID><teltsi_OperationalTrainNumber>719</teltsi_OperationalTrainNumber></OTN_ID></TrainIdentification>',
      '</JourneyProfile>',
      '<SegmentProfile SP_ID="876" SP_VersionMajor="1" SP_VersionMinor="0" xsi:type="x"/>',
      '<SegmentProfile SP_ID="877" SP_VersionMajor="2" SP_VersionMinor="1"/>',
      '<TrainCharacteristics TC_ID="TC-9" TC_VersionMajor="1" TC_VersionMinor="4"/>',
      '<RelatedTrainInformation>',
      '  <OwnTrain/>',
      '</RelatedTrainInformation>',
    ),
  );

  expect(journeyFiles(result)).toEqual([
    {
      root: 'JourneyProfile',
      fileName: 'JourneyProfile_719_v3.xml',
      text: [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<JourneyProfile xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" JP_Version="3">',
        '      <TrainIdentification><OTN_ID><teltsi_OperationalTrainNumber>719</teltsi_OperationalTrainNumber></OTN_ID></TrainIdentification>',
        '    </JourneyProfile>',
        '',
      ].join('\n'),
    },
    {
      root: 'SegmentProfile',
      fileName: 'SegmentProfile_876_v1.0.xml',
      text: '<?xml version="1.0" encoding="UTF-8"?>\n<SegmentProfile xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" SP_ID="876" SP_VersionMajor="1" SP_VersionMinor="0" xsi:type="x"/>\n',
    },
    {
      root: 'SegmentProfile',
      fileName: 'SegmentProfile_877_v2.1.xml',
      text: '<?xml version="1.0" encoding="UTF-8"?>\n<SegmentProfile xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" SP_ID="877" SP_VersionMajor="2" SP_VersionMinor="1"/>\n',
    },
    {
      root: 'TrainCharacteristics',
      fileName: 'TrainCharacteristics_TC-9_v1.4.xml',
      text: '<?xml version="1.0" encoding="UTF-8"?>\n<TrainCharacteristics xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" TC_ID="TC-9" TC_VersionMajor="1" TC_VersionMinor="4"/>\n',
    },
    {
      root: 'RelatedTrainInformation',
      fileName: 'reply.xml',
      text: [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<RelatedTrainInformation xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
        '      <OwnTrain/>',
        '    </RelatedTrainInformation>',
        '',
      ].join('\n'),
    },
  ]);
  expect(result).toMatchObject({ skippedFiles: [], dropped: [], sferaVersion: '4.00' });
});

test('a lifted element keeps the prefixes it inherits and declares its own prefixes once', async () => {
  const result = await importText(
    'reply.xml',
    '<SFERA_G2B_ReplyMessage xmlns:a="urn:a&amp;b">',
    HEADER,
    '<G2B_ReplyPayload><SegmentProfile xmlns:b="urn:b" a:x="1" SP_ID="1" SP_VersionMajor="1"/></G2B_ReplyPayload>',
    '</SFERA_G2B_ReplyMessage>',
  );

  expect(journeyFiles(result).map(({ text }) => text)).toEqual([
    '<?xml version="1.0" encoding="UTF-8"?>\n<SegmentProfile xmlns:b="urn:b" xmlns:a="urn:a&amp;b" a:x="1" SP_ID="1" SP_VersionMajor="1"/>\n',
  ]);
});

test('a lifted element from a message in another encoding is UTF-8', async () => {
  const content = new Uint8Array([
    ...bytes(
      '<?xml version="1.0" encoding="ISO-8859-1"?>',
      `<SFERA_G2B_ReplyMessage>${HEADER}<G2B_ReplyPayload><RelatedTrainInformation>`,
    ),
    0xe4,
    ...bytes('</RelatedTrainInformation></G2B_ReplyPayload></SFERA_G2B_ReplyMessage>'),
  ]);

  const result = await importSourceFile({ fileName: 'reply.xml', content });

  expect(journeyFiles(result).map(({ text }) => text)).toEqual([
    '<?xml version="1.0" encoding="UTF-8"?>\n<RelatedTrainInformation>ä</RelatedTrainInformation>\n',
  ]);
});

test('a lifted SegmentProfile or TrainCharacteristics without a minor version has no minor version in its name', async () => {
  const result = await importText(
    'reply.xml',
    ...reply(
      '<SegmentProfile SP_ID="876" SP_VersionMajor="1"/>',
      '<TrainCharacteristics TC_ID="7" TC_VersionMajor="01"/>',
    ),
  );

  expect(journeyFiles(result).map(({ fileName }) => fileName)).toEqual([
    'SegmentProfile_876_v1.xml',
    'TrainCharacteristics_7_v01.xml',
  ]);
});

test('a lifted SegmentProfile or TrainCharacteristics without an id or a major version is named after its root and the SourceFile', async () => {
  const result = await importText(
    'reply.xml',
    ...reply('<SegmentProfile SP_VersionMajor="1"/>', '<TrainCharacteristics TC_ID="7"/>'),
  );

  expect(journeyFiles(result).map(({ fileName }) => fileName)).toEqual([
    'SegmentProfile_reply.xml',
    'TrainCharacteristics_reply.xml',
  ]);
});

test('an id with a character that a file name cannot hold gives an underscore in the name', async () => {
  const result = await importText(
    'reply.xml',
    ...reply('<SegmentProfile SP_ID="a/b:c" SP_VersionMajor="1"/>'),
  );

  expect(journeyFiles(result).map(({ fileName }) => fileName)).toEqual([
    'SegmentProfile_a_b_c_v1.xml',
  ]);
});

test('a lifted JourneyProfile without a train number takes the SourceFile name', async () => {
  const result = await importText('reply.xml', ...reply('<JourneyProfile JP_Version="1"/>'));

  expect(journeyFiles(result).map(({ fileName }) => fileName)).toEqual(['reply.xml']);
});

test('an event message yields its whole event payload as one AuxiliaryJourneyFile, a JourneyProfile in it included', async () => {
  const result = await importText(
    'event.xml',
    '<SFERA_G2B_EventMessage>',
    HEADER,
    '  <G2B_EventPayload>',
    '    <JourneyProfile/>',
    '  </G2B_EventPayload>',
    '</SFERA_G2B_EventMessage>',
  );

  expect(result).toEqual({
    kind: 'yielded',
    root: 'SFERA_G2B_EventMessage',
    journeyFiles: [
      { root: 'G2B_EventPayload', fileName: 'event.xml', content: expect.any(Uint8Array) },
    ],
    skippedFiles: [],
    dropped: [],
    sferaVersion: '4.00',
  });
  expect(journeyFiles(result)[0]?.text).toBe(
    '<?xml version="1.0" encoding="UTF-8"?>\n<G2B_EventPayload>\n    <JourneyProfile/>\n  </G2B_EventPayload>\n',
  );
});

test('a message with several AuxiliaryJourneyFiles numbers them after the SourceFile name', async () => {
  const result = await importText(
    'reply.xml',
    ...reply(
      '<SegmentProfile SP_ID="1" SP_VersionMajor="1"/>',
      '<RelatedTrainInformation/>',
      '<RelatedTrainInformation/>',
    ),
  );

  expect(journeyFiles(result).map(({ fileName }) => fileName)).toEqual([
    'SegmentProfile_1_v1.xml',
    'reply_1.xml',
    'reply_2.xml',
  ]);
});

test('a reply that reports an error yields nothing, also when it carries JourneyFiles', async () => {
  const result = await importText(
    'reply.xml',
    ...reply(
      '<SegmentProfile SP_ID="1" SP_VersionMajor="1"/>',
      '<G2B_MessageResponse result="ERROR">',
      '  <G2B_Error errorCode="13"/>',
      '  <G2B_Error errorCode="14"/>',
      '</G2B_MessageResponse>',
    ),
  );

  expect(result).toEqual({
    kind: 'skipped',
    root: 'SFERA_G2B_ReplyMessage',
    reason: { kind: 'errorReply', code: '13' },
    sferaVersion: '4.00',
  });
});

test('a reply that reports an error without a code yields nothing', async () => {
  const result = await importText('reply.xml', ...reply('<G2B_MessageResponse result="ERROR"/>'));

  expect(result).toMatchObject({ kind: 'skipped', reason: { kind: 'errorReply' } });
});

test.each([
  ['JourneyProfile', 'JP_Status', 'Invalid', true],
  ['JourneyProfile', 'JP_Status', 'Unavailable', true],
  ['JourneyProfile', 'JP_Status', 'Valid', false],
  ['JourneyProfile', 'JP_Status', 'Update', false],
  ['JourneyProfile', 'JP_Status', 'Overwrite', false],
  ['SegmentProfile', 'SP_Status', 'Invalid', true],
  ['SegmentProfile', 'SP_Status', 'Valid', false],
])(
  'a %s as a BareSourceFile with %s="%s" is skipped: %s',
  async (root, attribute, status, skipped) => {
    const result = await importText('bare.xml', `<${root} ${attribute}="${status}"/>`);

    expect(result).toMatchObject({
      kind: 'yielded',
      journeyFiles: skipped ? [] : [{ root, fileName: 'bare.xml' }],
      skippedFiles: skipped ? [{ root, fileName: 'bare.xml', status }] : [],
    });
  },
);

test('a lifted JourneyProfile and SegmentProfile with a skipping status become SkippedFiles', async () => {
  const result = await importText(
    'reply.xml',
    ...reply(
      '<JourneyProfile JP_Status="Unavailable"/>',
      '<SegmentProfile SP_ID="1" SP_VersionMajor="1" SP_Status="Invalid"/>',
      '<SegmentProfile SP_ID="2" SP_VersionMajor="1" SP_Status="Valid"/>',
    ),
  );

  expect(result).toMatchObject({
    kind: 'yielded',
    journeyFiles: [{ fileName: 'SegmentProfile_2_v1.xml' }],
    skippedFiles: [
      { root: 'JourneyProfile', fileName: 'reply.xml', status: 'Unavailable' },
      { root: 'SegmentProfile', fileName: 'SegmentProfile_1_v1.xml', status: 'Invalid' },
    ],
  });
});

test('a TrainCharacteristics is never skipped for a status', async () => {
  const result = await importText(
    'tc.xml',
    '<TrainCharacteristics SP_Status="Invalid" JP_Status="Invalid"/>',
  );

  expect(result).toMatchObject({
    journeyFiles: [{ fileName: 'tc.xml' }],
    skippedFiles: [],
  });
});

test('a message whose only JourneyFile is skipped yields the SkippedFile', async () => {
  const result = await importText('reply.xml', ...reply('<JourneyProfile JP_Status="Invalid"/>'));

  expect(result).toMatchObject({
    kind: 'yielded',
    journeyFiles: [],
    skippedFiles: [{ status: 'Invalid' }],
  });
});

test.each([
  ['an empty reply payload', 'SFERA_G2B_ReplyMessage', reply()],
  [
    'a handshake reply',
    'SFERA_G2B_ReplyMessage',
    [
      '<SFERA_G2B_ReplyMessage>',
      HEADER,
      '<DAS_HandshakeAcknowledgement/>',
      '</SFERA_G2B_ReplyMessage>',
    ],
  ],
  [
    'a reply with only dropped content',
    'SFERA_G2B_ReplyMessage',
    reply('<G2B_MessageResponse result="OK"/>', '<PositionSpeed/>'),
  ],
  [
    'an event message without a payload',
    'SFERA_G2B_EventMessage',
    ['<SFERA_G2B_EventMessage>', HEADER, '</SFERA_G2B_EventMessage>'],
  ],
])('%s carries no JourneyFiles', async (_, root, lines) => {
  expect(await importText('message.xml', ...lines)).toEqual({
    kind: 'skipped',
    root,
    reason: { kind: 'noJourneyFiles' },
    sferaVersion: '4.00',
  });
});

test('a reply names every element it dropped once, in document order', async () => {
  const result = await importText(
    'reply.xml',
    ...reply(
      '<SegmentProfile SP_ID="1" SP_VersionMajor="1"/>',
      '<G2B_MessageResponse result="OK"/>',
      '<PositionSpeed/>',
      '<PositionSpeed/>',
      '<C_DAS_C_Advice/>',
      '<ForceDrivingModeChange/>',
      '<NetworkSpecificEvent/>',
      '<ExistingActiveDevice/>',
    ),
  );

  expect(result).toMatchObject({
    dropped: [
      'G2B_MessageResponse',
      'PositionSpeed',
      'C_DAS_C_Advice',
      'ForceDrivingModeChange',
      'NetworkSpecificEvent',
      'ExistingActiveDevice',
    ],
  });
});

test('a message states its SFERA version on both shapes of the result, and a BareSourceFile states none', async () => {
  const header = '<MessageHeader SFERA_version="3.10"/>';
  const yielded = await importText(
    'a.xml',
    `<SFERA_G2B_EventMessage>${header}<G2B_EventPayload/></SFERA_G2B_EventMessage>`,
  );
  const skipped = await importText(
    'b.xml',
    `<SFERA_G2B_ReplyMessage>${header}</SFERA_G2B_ReplyMessage>`,
  );
  const bareSourceFile = await importText('c.xml', '<SegmentProfile/>');

  expect(yielded).toMatchObject({ kind: 'yielded', sferaVersion: '3.10' });
  expect(skipped).toMatchObject({ kind: 'skipped', sferaVersion: '3.10' });
  expect(bareSourceFile).not.toHaveProperty('sferaVersion');
});
