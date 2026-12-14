// PROTOTYPE: a sample Journey that covers what the files measured showed. SP_A runs on a
// descending line, SP_B has a line change (a kilometre jump) between two boards, SP_C ends at a
// station where two lines meet (two reference points at one location), and SP_D has no
// kilometre reference point at all. Every TimingPoint and Signal has a reference point at its
// location, as TMS writes it; the boards every 1000 m are what the das_client mocks have.

const JOURNEY_PROFILE = `<?xml version="1.0" encoding="UTF-8"?>
<JourneyProfile JP_ID="JP_KM" JP_VersionMajor="1" JP_VersionMinor="0" JP_Status="Valid">
  <SegmentProfileReference SP_ID="SP_A" SP_VersionMajor="1" SP_VersionMinor="0" SP_Direction="Nominal">
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_RK"/></TimingPointReference>
    </TimingPointConstraints>
    <TimingPointConstraints TP_StopSkipPass="Passing_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_IMM"/></TimingPointReference>
    </TimingPointConstraints>
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_KUE"/></TimingPointReference>
    </TimingPointConstraints>
  </SegmentProfileReference>
  <SegmentProfileReference SP_ID="SP_B" SP_VersionMajor="1" SP_VersionMinor="0" SP_Direction="Nominal">
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_AG"/></TimingPointReference>
    </TimingPointConstraints>
    <TimingPointConstraints TP_StopSkipPass="Skipped_Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_STN"/></TimingPointReference>
    </TimingPointConstraints>
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_SZ"/></TimingPointReference>
    </TimingPointConstraints>
  </SegmentProfileReference>
  <SegmentProfileReference SP_ID="SP_C" SP_VersionMajor="1" SP_VersionMinor="0" SP_Direction="Nominal">
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_BRU"/></TimingPointReference>
    </TimingPointConstraints>
  </SegmentProfileReference>
  <SegmentProfileReference SP_ID="SP_D" SP_VersionMajor="1" SP_VersionMinor="0" SP_Direction="Nominal">
    <TimingPointConstraints TP_StopSkipPass="Passing_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_SIS"/></TimingPointReference>
    </TimingPointConstraints>
    <TimingPointConstraints TP_StopSkipPass="Stopping_Point">
      <TimingPointReference><TP_ID_Reference TP_ID="TP_FLU"/></TimingPointReference>
    </TimingPointConstraints>
  </SegmentProfileReference>
</JourneyProfile>
`;

function timingPoint(id: string, location: string, code: string): string {
  return `    <TimingPoint TP_ID="${id}" location="${location}">
      <TAF_TAP_LocationReference>
        <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>
        <teltsi_LocationPrimaryCode>${code}</teltsi_LocationPrimaryCode>
      </TAF_TAP_LocationReference>
    </TimingPoint>
`;
}

function signal(id: string, location: string, name: string, functions: readonly string[]): string {
  return `    <Signal>
      <Signal_ID signal_ID_Physical="${id}" location="${location}"/>
${functions.map((fn) => `      <SignalFunction>${fn}</SignalFunction>\n`).join('')}      <SignalPhysicalCharacteristics visualIdentifier="${name}"/>
    </Signal>
`;
}

function tafTapLocation(location: string, code: string, abbreviation: string, name: string): string {
  return `    <TAF_TAP_Location startEndQualifier="StartsEnds" startLocation="${location}" endLocation="${location}"
                      TAF_TAP_location_abbreviation="${abbreviation}" TAF_TAP_location_type="station">
      <TAF_TAP_LocationIdent>
        <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>
        <teltsi_LocationPrimaryCode>${code}</teltsi_LocationPrimaryCode>
        <teltsi_PrimaryLocationName>${name}</teltsi_PrimaryLocationName>
      </TAF_TAP_LocationIdent>
    </TAF_TAP_Location>
`;
}

/** A board, as the mocks have them, or a stamp at an element with `virtualMarker`, as TMS writes. */
function reference(location: string, km: string, virtual = false): string {
  return `    <KilometreReferencePoint location="${location}">
      <KM_Reference kmRef="${km}"${virtual ? ' virtualMarker="true"' : ''}/>
    </KilometreReferencePoint>
`;
}

function boards(length: number, kmAtZero: number, direction: 1 | -1, jumpAt?: { location: number; to: number }): string {
  let result = '';
  let km = kmAtZero;
  for (let location = 0; location <= length; location += 1000) {
    if (jumpAt && location === jumpAt.location) {
      km = jumpAt.to;
    } else if (location > 0) {
      km += direction;
    }
    result += reference(String(location), km.toFixed(1));
  }
  return result;
}

function segmentProfile(
  id: string,
  name: string,
  length: number,
  points: string,
  areas: string,
  context: string,
): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<SegmentProfile SP_ID="${id}" SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="${length}" SP_Name="${name}" SP_Status="Valid">
  <SP_Zone>
    <IM_ID>1285</IM_ID>
  </SP_Zone>
  <SP_Points>
${points}  </SP_Points>
  <SP_Areas>
${areas}  </SP_Areas>
${context ? `  <SP_ContextInformation>\n${context}  </SP_ContextInformation>\n` : ''}</SegmentProfile>
`;
}

/** Rotkreuz to Küssnacht: the kilometre falls along the track, from 45.2 at 0 to 33.2 at 12000. */
const SP_A = segmentProfile(
  'SP_A',
  'Rotkreuz - Küssnacht',
  12000,
  timingPoint('TP_RK', '0', '85001') +
    signal('SIG_A1', '850', 'A1', ['exit', 'intermediate', 'laneChange']) +
    signal('SIG_B2', '4600', 'B2', ['block']) +
    timingPoint('TP_IMM', '5300', '85002') +
    signal('SIG_C3', '9950', 'C3', ['block', 'distantOrRepeater']) +
    timingPoint('TP_KUE', '11800', '85003'),
  tafTapLocation('0', '85001', 'RK', 'Rotkreuz') +
    tafTapLocation('5300', '85002', 'IMM', 'Immensee') +
    tafTapLocation('11800', '85003', 'KÜ', 'Küssnacht am Rigi'),
  boards(12000, 45.2, -1) +
    reference('850', '44.3512', true) +
    reference('4600', '40.6', true) +
    reference('5300', '39.9', true) +
    reference('9950', '35.2487', true) +
    reference('11800', '33.4', true),
);

/** Arth-Goldau to Schwyz: the line changes at 4000 m, from km 20.1 to km 103.9. */
const SP_B = segmentProfile(
  'SP_B',
  'Arth-Goldau - Schwyz',
  9000,
  timingPoint('TP_AG', '0', '85004') +
    signal('SIG_D4', '2500', 'D4', []) +
    timingPoint('TP_STN', '6200', '85005') +
    signal('SIG_E5', '7000', 'E5', ['entry']) +
    timingPoint('TP_SZ', '8800', '85006'),
  tafTapLocation('0', '85004', 'AG', 'Arth-Goldau') +
    tafTapLocation('6200', '85005', 'STN', 'Steinen') +
    tafTapLocation('8800', '85006', 'SZ', 'Schwyz'),
  boards(9000, 17.1, 1, { location: 4000, to: 103.9 }) +
    reference('2500', '19.6', true) +
    reference('6200', '106.1', true) +
    reference('8800', '108.7', true),
);

/** Schwyz to Brunnen: Brunnen is where two lines meet, so it has two kilometres. */
const SP_C = segmentProfile(
  'SP_C',
  'Schwyz - Brunnen',
  5000,
  signal('SIG_F6', '2100', '', ['block', 'protection']) + timingPoint('TP_BRU', '4800', '85007'),
  tafTapLocation('4800', '85007', 'BRU', 'Brunnen'),
  boards(5000, 108.9, 1) +
    reference('2100', '111.0', true) +
    reference('4800', '113.7', true) +
    reference('4800', '0.0', true),
);

/** Brunnen to Flüelen: no kilometre reference point at all, as 184 of 391 TMS files. */
const SP_D = segmentProfile(
  'SP_D',
  'Brunnen - Flüelen',
  7000,
  signal('SIG_G7', '1200', 'G7', ['block']) +
    timingPoint('TP_SIS', '3500', '85008') +
    timingPoint('TP_FLU', '6900', '85009'),
  tafTapLocation('3500', '85008', '', 'Sisikon') +
    tafTapLocation('6900', '85009', 'FLU', 'Flüelen'),
  '',
);

export function prototypeSampleFiles(): File[] {
  const files: readonly [string, string][] = [
    ['SFERA_JP_KM.xml', JOURNEY_PROFILE],
    ['SFERA_SP_A.xml', SP_A],
    ['SFERA_SP_B.xml', SP_B],
    ['SFERA_SP_C.xml', SP_C],
    ['SFERA_SP_D.xml', SP_D],
  ];
  return files.map(([name, text]) => new File([text], name, { type: 'application/xml' }));
}
