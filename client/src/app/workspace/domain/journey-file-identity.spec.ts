import { journeyFileIdentity } from './journey-file-identity';

function attributes(values: Record<string, string>): (name: string) => string | null {
  return (name) => values[name] ?? null;
}

describe('journeyFileIdentity', () => {
  it('identifies a SegmentProfile by id and both versions as integers, whatever its name', () => {
    expect(
      journeyFileIdentity(
        'SegmentProfile',
        'a.xml',
        attributes({ SP_ID: '876', SP_VersionMajor: '01', SP_VersionMinor: '0' }),
      ),
    ).toBe(
      journeyFileIdentity(
        'SegmentProfile',
        'b.xml',
        attributes({ SP_ID: '876', SP_VersionMajor: '1', SP_VersionMinor: '00' }),
      ),
    );
  });

  it('tells a missing minor version from 0', () => {
    expect(
      journeyFileIdentity(
        'TrainCharacteristics',
        'a.xml',
        attributes({ TC_ID: '7', TC_VersionMajor: '1' }),
      ),
    ).not.toBe(
      journeyFileIdentity(
        'TrainCharacteristics',
        'a.xml',
        attributes({ TC_ID: '7', TC_VersionMajor: '1', TC_VersionMinor: '0' }),
      ),
    );
  });

  it('gives every JourneyProfile the same identity', () => {
    expect(journeyFileIdentity('JourneyProfile', 'a.xml', attributes({}))).toBe(
      journeyFileIdentity('JourneyProfile', 'b.xml', attributes({ JP_Version: '9' })),
    );
  });

  it('identifies an AuxiliaryJourneyFile and a SegmentProfile without an id by the uploaded name', () => {
    const related = journeyFileIdentity('RelatedTrainInformation', 'a.xml', attributes({}));

    expect(related).toBe(journeyFileIdentity('G2B_EventPayload', 'a.xml', attributes({})));
    expect(related).not.toBe(
      journeyFileIdentity('RelatedTrainInformation', 'b.xml', attributes({})),
    );
    expect(
      journeyFileIdentity('SegmentProfile', 'a.xml', attributes({ SP_VersionMajor: '1' })),
    ).toBe(related);
  });
});
