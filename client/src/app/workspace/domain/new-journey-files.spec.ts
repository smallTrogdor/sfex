import { JOURNEY_FILE_ROOTS } from './journey-file-root';
import {
  buildNewJourneyFiles,
  generateJourneyProfileFileName,
  generateSegmentProfileId,
  generateTrainCharacteristicsId,
  isCompleteNewJourneyFiles,
  newJourneyFileNames,
  refuseNewJourneyFiles,
  type JourneyFileSetInventory,
  type NewJourneyFiles,
} from './new-journey-files';

const NOTHING: NewJourneyFiles = { segmentProfiles: [], imId: '', ruId: '' };
const EMPTY_JOURNEY_FILE_SET: JourneyFileSetInventory = {
  hasJourneyProfile: false,
  hasTrainCharacteristics: false,
  segmentProfiles: [],
};

function parse(content: string): Element {
  const xml = new DOMParser().parseFromString(content, 'application/xml');
  expect(xml.getElementsByTagName('parsererror')).toHaveLength(0);
  return xml.documentElement;
}

/** The SP_ID, versions and IM_ID of each SegmentProfileReference of a JourneyProfile. */
function references(journeyProfile: Element): (string | null | undefined)[][] {
  return Array.from(journeyProfile.querySelectorAll('SegmentProfileReference'), (reference) => [
    reference.getAttribute('SP_ID'),
    reference.getAttribute('SP_VersionMajor'),
    reference.getAttribute('SP_VersionMinor'),
    reference.querySelector('SP_Zone > IM_ID')?.textContent,
  ]);
}

describe('generated names', () => {
  const a = (): number => 0;

  it('gives a SegmentProfile and a TrainCharacteristics a prefix and 20 letters and digits', () => {
    expect(generateSegmentProfileId(a)).toBe('SP_AAAAAAAAAAAAAAAAAAAA');
    expect(generateTrainCharacteristicsId(a)).toBe('TC_AAAAAAAAAAAAAAAAAAAA');
  });

  it('names a JourneyProfile JP_, 20 letters and digits, and version 0.0', () => {
    expect(generateJourneyProfileFileName(a)).toBe('JP_AAAAAAAAAAAAAAAAAAAA_v0.0.xml');
  });
});

describe('newJourneyFileNames', () => {
  it('lists the JourneyProfile, then the SegmentProfiles in form order, then the TrainCharacteristics', () => {
    expect(
      newJourneyFileNames({
        journeyProfileFileName: 'JP_X_v0.0.xml',
        trainCharacteristicsId: 'TC_X',
        segmentProfiles: [
          { spId: 'SP_B', versionMajor: '0', versionMinor: '0', length: '100' },
          { spId: 'SP_A', versionMajor: '2', versionMinor: '1', length: '100' },
          { spId: 'SP_C', versionMajor: '3', length: '100' },
        ],
        imId: '1285',
        ruId: '1285',
      }),
    ).toEqual(['JP_X_v0.0.xml', 'SP_B_v0.0.xml', 'SP_A_v2.1.xml', 'SP_C_v3.xml', 'TC_X_v0.0.xml']);
  });

  it('replaces a character of an SP_ID that a file name should not have', () => {
    expect(
      newJourneyFileNames({
        ...NOTHING,
        segmentProfiles: [{ spId: 'a/b c', versionMajor: '0', versionMinor: '0', length: '1' }],
      }),
    ).toEqual(['a-b-c_v0.0.xml']);
  });
});

describe('isCompleteNewJourneyFiles', () => {
  const segment = { spId: 'SP_A', versionMajor: '0', versionMinor: '0', length: '1200' };

  it('needs one file or more', () => {
    expect(isCompleteNewJourneyFiles(NOTHING)).toBe(false);
    expect(isCompleteNewJourneyFiles({ ...NOTHING, journeyProfileFileName: 'jp.xml' })).toBe(true);
  });

  it.each(['1200', '12.5', ' 7 '])('takes the SP_Length "%s"', (length) => {
    expect(
      isCompleteNewJourneyFiles({
        ...NOTHING,
        imId: '1285',
        segmentProfiles: [{ ...segment, length }],
      }),
    ).toBe(true);
  });

  it.each(['', ' ', '0', '0.0', '-5', 'abc', '12m', '0x10', '0b11', '1e3', 'Infinity'])(
    'refuses the SP_Length "%s"',
    (length) => {
      expect(
        isCompleteNewJourneyFiles({
          ...NOTHING,
          imId: '1285',
          segmentProfiles: [{ ...segment, length }],
        }),
      ).toBe(false);
    },
  );

  it('needs an SP_ID and the IM_ID for a SegmentProfile', () => {
    const request = { ...NOTHING, imId: '1285', segmentProfiles: [segment] };

    expect(isCompleteNewJourneyFiles(request)).toBe(true);
    expect(isCompleteNewJourneyFiles({ ...request, imId: ' ' })).toBe(false);
    expect(
      isCompleteNewJourneyFiles({ ...request, segmentProfiles: [{ ...segment, spId: '' }] }),
    ).toBe(false);
  });

  it('needs the TC_RU_ID for a TrainCharacteristics only', () => {
    expect(isCompleteNewJourneyFiles({ ...NOTHING, trainCharacteristicsId: 'TC_X' })).toBe(false);
    expect(
      isCompleteNewJourneyFiles({ ...NOTHING, trainCharacteristicsId: 'TC_X', ruId: '1285' }),
    ).toBe(true);
  });
});

describe('refuseNewJourneyFiles', () => {
  const segment = { spId: 'SP_A', versionMajor: '1', versionMinor: '0', length: '1200' };
  const request: NewJourneyFiles = { ...NOTHING, imId: '1285', segmentProfiles: [segment] };

  it('accepts files that the Journey file set does not have', () => {
    expect(refuseNewJourneyFiles(request, EMPTY_JOURNEY_FILE_SET)).toBeUndefined();
  });

  it('refuses an incomplete request', () => {
    expect(refuseNewJourneyFiles(NOTHING, EMPTY_JOURNEY_FILE_SET)).toEqual({
      reason: 'incomplete',
    });
  });

  it('refuses a second JourneyProfile and a second TrainCharacteristics', () => {
    expect(
      refuseNewJourneyFiles(
        { ...NOTHING, journeyProfileFileName: 'jp.xml' },
        { ...EMPTY_JOURNEY_FILE_SET, hasJourneyProfile: true },
      ),
    ).toEqual({ reason: 'journeyProfileExists' });
    expect(
      refuseNewJourneyFiles(
        { ...NOTHING, trainCharacteristicsId: 'TC_X', ruId: '1285' },
        { ...EMPTY_JOURNEY_FILE_SET, hasTrainCharacteristics: true },
      ),
    ).toEqual({ reason: 'trainCharacteristicsExists' });
  });

  it('refuses an SP_ID and version that a SegmentProfile of the Journey file set has, also with leading zeros', () => {
    const journeyFileSet = {
      ...EMPTY_JOURNEY_FILE_SET,
      segmentProfiles: [{ spId: 'SP_A', versionMajor: '01', versionMinor: '00' }],
    };

    expect(refuseNewJourneyFiles(request, journeyFileSet)).toEqual({
      reason: 'segmentProfileExists',
      spIds: ['SP_A'],
    });
  });

  it('accepts the SP_ID of a SegmentProfile of the Journey file set in another version', () => {
    const journeyFileSet = {
      ...EMPTY_JOURNEY_FILE_SET,
      segmentProfiles: [{ spId: 'SP_A', versionMajor: '2', versionMinor: '0' }],
    };

    expect(refuseNewJourneyFiles(request, journeyFileSet)).toBeUndefined();
  });

  it('refuses the same SP_ID and version twice in one request', () => {
    expect(
      refuseNewJourneyFiles(
        { ...request, segmentProfiles: [segment, segment] },
        EMPTY_JOURNEY_FILE_SET,
      ),
    ).toEqual({ reason: 'segmentProfileExists', spIds: ['SP_A'] });
  });
});

describe('buildNewJourneyFiles', () => {
  const request: NewJourneyFiles = {
    journeyProfileFileName: 'JP_X_v0.0.xml',
    trainCharacteristicsId: 'TC_X',
    segmentProfiles: [
      { spId: 'SP_NEW', versionMajor: '0', versionMinor: '0', length: '1200' },
      { spId: 'SP_GAP', versionMajor: '3', length: '80.5' },
    ],
    imId: '0085',
    ruId: '1285',
  };

  it('gives every file an AcceptedRoot and well-formed content with an XML declaration', () => {
    const files = buildNewJourneyFiles(request, []);

    expect(files.map(({ fileName, root }) => [fileName, root])).toEqual([
      ['JP_X_v0.0.xml', 'JourneyProfile'],
      ['SP_NEW_v0.0.xml', 'SegmentProfile'],
      ['SP_GAP_v3.xml', 'SegmentProfile'],
      ['TC_X_v0.0.xml', 'TrainCharacteristics'],
    ]);
    for (const { root, content } of files) {
      expect(JOURNEY_FILE_ROOTS).toContain(root);
      expect(content.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n')).toBe(true);
      expect(parse(content).localName).toBe(root);
    }
  });

  it('gives a SegmentProfile the SP_ID, versions, SP_Length and IM_ID of the form', () => {
    const [, first, second] = buildNewJourneyFiles(request, []).map(({ content }) =>
      parse(content),
    );

    expect(first.getAttribute('SP_ID')).toBe('SP_NEW');
    expect(first.getAttribute('SP_VersionMajor')).toBe('0');
    expect(first.getAttribute('SP_VersionMinor')).toBe('0');
    expect(first.getAttribute('SP_Length')).toBe('1200');
    expect(first.querySelector('SP_Zone > IM_ID')?.textContent).toBe('0085');
    expect(second.getAttribute('SP_VersionMajor')).toBe('3');
    expect(second.hasAttribute('SP_VersionMinor')).toBe(false);
    expect(second.getAttribute('SP_Length')).toBe('80.5');
  });

  it('gives a TrainCharacteristics its TC_ID, version 0.0, the TC_RU_ID and an empty TC_Features', () => {
    const trainCharacteristics = parse(buildNewJourneyFiles(request, []).at(-1)!.content);

    expect(trainCharacteristics.getAttribute('TC_ID')).toBe('TC_X');
    expect(trainCharacteristics.getAttribute('TC_VersionMajor')).toBe('0');
    expect(trainCharacteristics.getAttribute('TC_VersionMinor')).toBe('0');
    expect(Array.from(trainCharacteristics.children, (child) => child.localName)).toEqual([
      'TC_RU_ID',
      'TC_Features',
    ]);
    expect(trainCharacteristics.querySelector('TC_RU_ID')?.textContent).toBe('1285');
    expect(trainCharacteristics.querySelector('TC_Features')?.childNodes).toHaveLength(0);
  });

  it('gives a JourneyProfile an empty TrainIdentification, then a reference to every SegmentProfile of the Journey file set, then to the new ones', () => {
    const journeyProfile = parse(
      buildNewJourneyFiles(request, [
        { spId: 'SP_OLD', versionMajor: '1', versionMinor: '2', imId: '1185' },
        { spId: 'SP_BARE', versionMajor: '4' },
      ])[0].content,
    );

    expect(journeyProfile.firstElementChild?.localName).toBe('TrainIdentification');
    expect(journeyProfile.firstElementChild?.childNodes).toHaveLength(0);
    expect(references(journeyProfile)).toEqual([
      ['SP_OLD', '1', '2', '1185'],
      ['SP_BARE', '4', null, undefined],
      ['SP_NEW', '0', '0', '0085'],
      ['SP_GAP', '3', null, '0085'],
    ]);
  });

  it('escapes the characters that XML reserves', () => {
    const [segmentProfile] = buildNewJourneyFiles(
      {
        segmentProfiles: [{ spId: 'a<"&\'>b', versionMajor: '0', versionMinor: '0', length: '1' }],
        imId: '<&>',
        ruId: '',
      },
      [],
    );
    const root = parse(segmentProfile.content);

    expect(root.getAttribute('SP_ID')).toBe('a<"&\'>b');
    expect(root.querySelector('IM_ID')?.textContent).toBe('<&>');
  });

  it('trims the values of the form', () => {
    const [segmentProfile] = buildNewJourneyFiles(
      {
        segmentProfiles: [{ spId: ' SP_A ', versionMajor: '0', versionMinor: '0', length: ' 5 ' }],
        imId: ' 1285 ',
        ruId: '',
      },
      [],
    );
    const root = parse(segmentProfile.content);

    expect(segmentProfile.fileName).toBe('SP_A_v0.0.xml');
    expect(root.getAttribute('SP_ID')).toBe('SP_A');
    expect(root.getAttribute('SP_Length')).toBe('5');
    expect(root.querySelector('IM_ID')?.textContent).toBe('1285');
  });
});
