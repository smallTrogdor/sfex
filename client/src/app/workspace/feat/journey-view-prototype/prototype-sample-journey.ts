// PROTOTYPE, throw me away. Synthetic journey with enough rows to judge density.
// Three SegmentProfiles, about 25 Service Points and 60 Signals. Names are made up.

interface SampleStation {
  readonly tpId: string;
  readonly name: string;
  readonly abbreviation: string;
  readonly code: string;
  readonly location: number;
  readonly stopSkipPass?: 'Stopping_Point' | 'Passing_Point' | 'Skipped_Stopping_Point';
  /** The TAF_TAP_Location lives in another SegmentProfile, or is shared with another TimingPoint. */
  readonly locationDefinedElsewhere?: boolean;
}

interface SampleSegment {
  readonly id: string;
  readonly name: string;
  readonly length: number;
  /** KilometreReferencePoints of the SegmentProfile. SP_PROTO_2 has a kilometre jump. */
  readonly kmReferences: readonly { readonly location: number; readonly kmRef: number }[];
  readonly stations: readonly SampleStation[];
}

const SEGMENTS: readonly SampleSegment[] = [
  {
    id: 'SP_PROTO_1',
    name: 'Alpwil - Kornau',
    length: 48000,
    kmReferences: [{ location: 0, kmRef: 12.4 }],
    stations: [
      { tpId: 'TP_ALP', name: 'Alpwil', abbreviation: 'AW', code: '10001', location: 0, stopSkipPass: 'Stopping_Point' },
      { tpId: 'TP_BAC', name: 'Bachtal', abbreviation: 'BT', code: '10002', location: 6200, stopSkipPass: 'Passing_Point' },
      { tpId: 'TP_BRE', name: 'Brengg', abbreviation: 'BRE', code: '10003', location: 11850, stopSkipPass: 'Stopping_Point' },
      { tpId: 'TP_DOR', name: 'Dorfmatt', abbreviation: 'DM', code: '10004', location: 17400, stopSkipPass: 'Skipped_Stopping_Point' },
      { tpId: 'TP_EGG', name: 'Eggwald', abbreviation: 'EGW', code: '10005', location: 22900 },
      { tpId: 'TP_FEL', name: 'Felsenau', abbreviation: 'FEL', code: '10006', location: 27100, stopSkipPass: 'Passing_Point' },
      { tpId: 'TP_GLE', name: 'Gleisdreieck Nord', abbreviation: 'GDN', code: '10007', location: 33300, stopSkipPass: 'Passing_Point' },
      { tpId: 'TP_GLE_S', name: 'Gleisdreieck Nord', abbreviation: 'GDN', code: '10007', location: 33900, stopSkipPass: 'Passing_Point', locationDefinedElsewhere: true },
      { tpId: 'TP_HOF', name: 'Hofstetten', abbreviation: 'HOF', code: '10008', location: 39750, stopSkipPass: 'Stopping_Point' },
      { tpId: 'TP_KOR', name: 'Kornau', abbreviation: 'KO', code: '10009', location: 48000, stopSkipPass: 'Stopping_Point' },
    ],
  },
  {
    id: 'SP_PROTO_2',
    name: 'Kornau - Seewil',
    length: 131000,
    kmReferences: [
      { location: 0, kmRef: 60.4 },
      { location: 60000, kmRef: 3.0 },
    ],
    stations: [
      { tpId: 'TP_KOR_2', name: 'Kornau', abbreviation: 'KO', code: '10009', location: 0, stopSkipPass: 'Stopping_Point', locationDefinedElsewhere: true },
      { tpId: 'TP_LIN', name: 'Lindenhof', abbreviation: 'LIH', code: '10010', location: 14500, stopSkipPass: 'Passing_Point' },
      { tpId: 'TP_MOO', name: 'Moosbrugg', abbreviation: 'MOB', code: '10011', location: 31200, stopSkipPass: 'Passing_Point' },
      { tpId: 'TP_NEU', name: 'Neuried', abbreviation: 'NR', code: '10012', location: 52800, stopSkipPass: 'Stopping_Point' },
      { tpId: 'TP_OBE', name: 'Oberhalden', abbreviation: 'OBH', code: '10013', location: 74000, stopSkipPass: 'Passing_Point' },
      { tpId: 'TP_PFA', name: 'Pfaffenried', abbreviation: 'PFR', code: '10014', location: 96300, stopSkipPass: 'Passing_Point' },
      { tpId: 'TP_RIE', name: 'Riedbach', abbreviation: 'RB', code: '10015', location: 113900, stopSkipPass: 'Skipped_Stopping_Point' },
      { tpId: 'TP_SEE', name: 'Seewil', abbreviation: 'SW', code: '10016', location: 131000, stopSkipPass: 'Stopping_Point' },
    ],
  },
  {
    id: 'SP_PROTO_3',
    name: 'Seewil - Zollbrück',
    length: 36000,
    kmReferences: [{ location: 0, kmRef: 74.0 }],
    stations: [
      { tpId: 'TP_SEE_3', name: 'Seewil', abbreviation: 'SW', code: '10016', location: 0, stopSkipPass: 'Stopping_Point', locationDefinedElsewhere: true },
      { tpId: 'TP_TAN', name: 'Tannegg', abbreviation: 'TAN', code: '10017', location: 7300, stopSkipPass: 'Passing_Point' },
      { tpId: 'TP_URN', name: 'Urnerboden', abbreviation: 'UB', code: '10018', location: 15100, stopSkipPass: 'Stopping_Point' },
      { tpId: 'TP_WAL', name: 'Waldegg', abbreviation: 'WE', code: '10019', location: 22650, stopSkipPass: 'Passing_Point' },
      { tpId: 'TP_ZOL', name: 'Zollbrück', abbreviation: 'ZB', code: '10020', location: 36000, stopSkipPass: 'Stopping_Point' },
    ],
  },
];

const INDENT = '        ';

export interface SampleFile {
  readonly name: string;
  readonly text: string;
}

export function sampleJourneyFiles(): readonly SampleFile[] {
  return [
    { name: 'SFERA_JP_PROTO.xml', text: journeyProfile() },
    ...SEGMENTS.map((segment, index) => ({
      name: `SFERA_SP_PROTO_${index + 1}.xml`,
      text: segmentProfile(segment, index),
    })),
    { name: 'SFERA_TC_PROTO.xml', text: trainCharacteristics() },
  ];
}

function journeyProfile(): string {
  const references = SEGMENTS.map((segment) => {
    const constraints = segment.stations
      .filter((station) => station.stopSkipPass)
      .map(
        (station) => `
        <TimingPointConstraints TP_StopSkipPass="${station.stopSkipPass}">
            <TimingPointReference>
                <TP_ID_Reference TP_ID="${station.tpId}"/>
            </TimingPointReference>
        </TimingPointConstraints>`,
      )
      .join('\n');
    return `
    <SegmentProfileReference SP_ID="${segment.id}" SP_VersionMajor="1" SP_VersionMinor="0" SP_Direction="Nominal">
        <SP_Zone>
            <IM_ID>1285</IM_ID>
        </SP_Zone>
${constraints}
    </SegmentProfileReference>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<JourneyProfile xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" JP_Status="Valid" JP_Version="1">
    <TrainIdentification>
        <OTN_ID>
            <teltsi_Company>1285</teltsi_Company>
            <teltsi_OperationalTrainNumber>9902</teltsi_OperationalTrainNumber>
            <teltsi_StartDate>2026-12-04</teltsi_StartDate>
        </OTN_ID>
    </TrainIdentification>
${references}
</JourneyProfile>
`;
}

function segmentProfile(segment: SampleSegment, segmentIndex: number): string {
  const points = [
    ...segment.stations.map((station) => ({
      location: station.location,
      xml: `${INDENT}<TimingPoint TP_ID="${station.tpId}" location="${station.location}">
${INDENT}    <TAF_TAP_LocationReference>
${INDENT}        <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>
${INDENT}        <teltsi_LocationPrimaryCode>${station.code}</teltsi_LocationPrimaryCode>
${INDENT}    </TAF_TAP_LocationReference>
${INDENT}</TimingPoint>`,
    })),
    ...signals(segment, segmentIndex).map((signal) => ({
      location: signal.location,
      xml: `${INDENT}<Signal>
${INDENT}    <Signal_ID signal_ID_Physical="${signal.physicalId}" location="${signal.location}"/>
${signal.functions.map((fn) => `${INDENT}    <SignalFunction>${fn}</SignalFunction>`).join('\n')}${
        signal.visualIdentifier
          ? `\n${INDENT}    <SignalPhysicalCharacteristics visualIdentifier="${signal.visualIdentifier}"/>`
          : ''
      }
${INDENT}</Signal>`,
    })),
  ]
    .sort((a, b) => a.location - b.location)
    .map((point) => point.xml)
    .join('\n\n');
  const locations = segment.stations
    .filter((station) => !station.locationDefinedElsewhere)
    .map(
      (station) => `${INDENT}<TAF_TAP_Location startEndQualifier="StartsEnds" startLocation="${station.location}" endLocation="${station.location}"
${INDENT}                  TAF_TAP_location_abbreviation="${station.abbreviation}" TAF_TAP_location_type="station">
${INDENT}    <TAF_TAP_LocationIdent>
${INDENT}        <teltsi_CountryCodeISO>CH</teltsi_CountryCodeISO>
${INDENT}        <teltsi_LocationPrimaryCode>${station.code}</teltsi_LocationPrimaryCode>
${INDENT}        <teltsi_PrimaryLocationName>${station.name}</teltsi_PrimaryLocationName>
${INDENT}    </TAF_TAP_LocationIdent>
${INDENT}</TAF_TAP_Location>`,
    )
    .join('\n\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<SegmentProfile xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" SP_ID="${segment.id}"
                SP_VersionMajor="1" SP_VersionMinor="0" SP_Length="${segment.length}" SP_Name="${segment.name}" SP_Status="Valid">
    <SP_Zone>
        <IM_ID>1285</IM_ID>
    </SP_Zone>

    <SP_Points>
${points}
    </SP_Points>

    <SP_Areas>
${locations}
    </SP_Areas>

    <SP_ContextInformation>
${segment.kmReferences
  .map(
    (reference) => `${INDENT}<KilometreReferencePoint location="${reference.location}">
${INDENT}    <KM_Reference kmRef="${reference.kmRef.toFixed(3)}"/>
${INDENT}</KilometreReferencePoint>`,
  )
  .join('\n')}
    </SP_ContextInformation>
</SegmentProfile>
`;
}

interface SampleSignal {
  readonly physicalId: string;
  readonly location: number;
  readonly functions: readonly string[];
  readonly visualIdentifier?: string;
}

/** An entry signal before and an exit signal after each station, and block signals between. */
function signals(segment: SampleSegment, segmentIndex: number): SampleSignal[] {
  const result: SampleSignal[] = [];
  let n = 0;
  const id = () => `SIG_P${segmentIndex + 1}_${String(++n).padStart(3, '0')}`;
  segment.stations.forEach((station, index) => {
    if (station.locationDefinedElsewhere && station.location === 0) {
      return;
    }
    const prefix = station.abbreviation.slice(0, 2);
    if (station.location > 0) {
      result.push({ physicalId: id(), location: station.location - 450, functions: ['entry'], visualIdentifier: `${prefix}E` });
    }
    if (station.location < segment.length) {
      result.push({
        physicalId: id(),
        location: station.location + 300,
        functions: index % 3 === 0 ? ['exit', 'block'] : ['exit'],
        visualIdentifier: index % 4 === 2 ? undefined : `${prefix}A`,
      });
    }
    const next = segment.stations[index + 1];
    if (next && next.location - station.location > 9000) {
      const block = Math.round((station.location + next.location) / 2 / 100) * 100;
      result.push({ physicalId: id(), location: block, functions: ['block', 'distantOrRepeater'], visualIdentifier: `B${Math.round(block / 100)}` });
    }
  });
  return result;
}

/**
 * The kilometre at a location, from the nearest KilometreReferencePoint at or before it.
 * PROTOTYPE: reads the sample data, not the XML. The follow-up issue moves this into the projection.
 */
export function sampleKilometre(segmentProfileId: string, location: number): number | undefined {
  const reference = sampleKmReference(segmentProfileId, location);
  return reference ? reference.kmRef + (location - reference.location) / 1000 : undefined;
}

/** The location of a kilometre, measured from the reference point that applies at `currentLocation`. */
export function sampleLocationAt(
  segmentProfileId: string,
  currentLocation: number,
  km: number,
): number | undefined {
  const reference = sampleKmReference(segmentProfileId, currentLocation);
  return reference ? Math.round(reference.location + (km - reference.kmRef) * 1000) : undefined;
}

function sampleKmReference(segmentProfileId: string, location: number) {
  const references = SEGMENTS.find((segment) => segment.id === segmentProfileId)?.kmReferences ?? [];
  return references.filter((reference) => reference.location <= location).at(-1);
}

function trainCharacteristics(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<TrainCharacteristics xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" TC_ID="TC_PROTO" TC_VersionMajor="1" TC_VersionMinor="0">
    <TC_RU_ID>1285</TC_RU_ID>
    <TC_Features trainCategoryCode="N" brakedWeightPercentage="150" trainLength="150" trainMaxSpeed="140"/>
</TrainCharacteristics>
`;
}
