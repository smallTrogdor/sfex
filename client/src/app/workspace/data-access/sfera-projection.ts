// Fixture → SFERA projection.
//
// Pure function that turns a `FixtureJourney` into the three SFERA documents
// the existing SFERA adapter serialises (`JourneyProfile`, `SegmentProfile[]`,
// one `TrainCharacteristics`).
//
// Shape rules follow the `1513_OL_ZUE` reference fixture (see umbrella
// `README.md` → "Reference fixture"):
//
// - one `SegmentProfile` per service point, in author order;
// - intermediate timeline points attach to the preceding service point's SP;
// - one `TrainCharacteristicsRef` on the first SPR at `location="0"`;
// - deterministic SP and TC identifiers from `TrainConfig`.
//
// Curve-point NSPs delegate to the codec in ticket 025 so the projector and
// the reverse projector agree on NSP shape.

import {
  bracketStationGroupsOf,
  deterministicSegmentProfileId,
  deterministicTrainCharacteristicsId,
  splitTimelineByServicePoint,
  type BaliseEntry,
  type FixtureJourney,
  type JourneyProfile,
  type KilometreReferenceEntry,
  type OpaqueXmlElement,
  type OpaqueXmlNode,
  type ProtectionSectionEntry,
  type SegmentProfile,
  type SegmentProfileReference,
  type ServicePointEntry,
  type ServicePointGroup,
  type SignalEntry,
  type SpeedChangeEntry,
  type TimelinePoint,
  type TimelineSegment,
  type TrainCharacteristics,
  type TrainCharacteristicsRef,
  type TrainConfig,
} from '../domain';
import { encodeFixtureEntry, type NspEncodeContext } from './sfera-nsp-codec';
import { projectImportedFixture } from './imported-fixture-projection';

export class ProjectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProjectionError';
  }
}

export interface ProjectedSfera {
  readonly journeyProfile: JourneyProfile;
  readonly segmentProfiles: readonly SegmentProfile[];
  readonly trainCharacteristics: readonly TrainCharacteristics[];
}

/**
 * Project a `FixtureJourney` to SFERA. Deterministic: identical fixtures
 * produce byte-identical SFERA once serialised. Throws `ProjectionError`
 * when the timeline cannot be projected (intermediate points without a
 * preceding service point).
 */
export function projectFixtureToSfera(fixture: FixtureJourney): ProjectedSfera {
  if (fixture.trainConfig.sourceDocument) return projectImportedFixture(fixture);
  const groups = splitTimelineByServicePoint(fixture.timeline);
  const leading = groups.find((group) => group.servicePoint === null);
  if (leading && leading.intermediates.length > 0) {
    throw new ProjectionError(
      'Timeline starts with intermediate points before any service point; add a service point first.',
    );
  }

  const servicePointGroups = groups.filter(
    (group): group is ServicePointGroup & { servicePoint: ServicePointEntry } =>
      group.servicePoint !== null,
  );

  const teltsiCompany = fixture.trainConfig.trainIdentification.otn.company;
  const nspContext: NspEncodeContext = { teltsiCompany };

  const servicePointIds = servicePointGroups.map((group, index) =>
    deterministicSegmentProfileId(fixture.trainConfig, group.servicePoint, index + 1),
  );
  const segmentProfiles = servicePointGroups.map((group, index) =>
    buildSegmentProfile(
      group.servicePoint,
      group.intermediates,
      servicePointIds[index],
      fixture.trainConfig,
      nspContext,
    ),
  );

  const trainCharacteristics = buildTrainCharacteristics(fixture.trainConfig);
  const journeyProfile = buildJourneyProfile(
    fixture.trainConfig,
    servicePointGroups,
    servicePointIds,
    trainCharacteristics,
    fixture.segments,
    fixture.timeline,
  );

  return {
    journeyProfile,
    segmentProfiles,
    trainCharacteristics: [trainCharacteristics],
  };
}

// ---------------------------------------------------------------------------
// SegmentProfile
// ---------------------------------------------------------------------------

function buildSegmentProfile(
  servicePoint: ServicePointEntry,
  intermediates: readonly TimelinePoint[],
  id: string,
  trainConfig: TrainConfig,
  nspContext: NspEncodeContext,
): SegmentProfile {
  const { major, minor } = trainConfig.versions.segmentProfile;
  const name = servicePoint.name ?? servicePoint.abbreviation;

  const opaqueChildren: OpaqueXmlNode[] = [buildZone(trainConfig)];
  if (servicePoint.localPositionMeters === undefined) {
    throw new ProjectionError('Set the service point local position in metres.');
  }
  const spPoints = buildSpPoints(intermediates, nspContext);
  const timingPoint = element(
    'TimingPoint',
    [
      { name: 'TP_ID', value: servicePoint.abbreviation || id },
      ...locationAttributes(servicePoint.localPositionMeters),
      ...(servicePoint.abbreviation
        ? [{ name: 'TP_abbreviation', value: servicePoint.abbreviation }]
        : []),
    ],
    [],
  );
  opaqueChildren.push(element('SP_Points', [], [timingPoint, ...(spPoints?.children ?? [])]));

  const spContextInformation = buildSpContextInformation(intermediates);
  if (spContextInformation) opaqueChildren.push(spContextInformation);

  return {
    id,
    majorVersion: String(major),
    minorVersion: String(minor),
    name,
    lengthMeters: computeSegmentLength(servicePoint, intermediates),
    opaqueChildren,
  };
}

function computeSegmentLength(
  servicePoint: ServicePointEntry,
  intermediates: readonly TimelinePoint[],
): number | undefined {
  const length = servicePoint.segmentLengthMeters;
  if (length === undefined || !Number.isInteger(length) || length < 0) {
    throw new ProjectionError('Set an explicit, non-negative segment length in metres.');
  }
  for (const point of [servicePoint, ...intermediates]) {
    const position = point.localPositionMeters;
    if (
      position !== undefined &&
      (!Number.isInteger(position) || position < 0 || position > length)
    ) {
      throw new ProjectionError('Local positions must be whole metres within the owning segment.');
    }
  }
  return length;
}

function buildSpPoints(
  intermediates: readonly TimelinePoint[],
  nspContext: NspEncodeContext,
): OpaqueXmlElement | undefined {
  const children: OpaqueXmlElement[] = [];
  for (const point of intermediates) {
    const element = projectPoint(point, nspContext);
    if (element) children.push(element);
  }
  if (children.length === 0) return undefined;
  return element('SP_Points', [], children);
}

function projectPoint(
  point: TimelinePoint,
  nspContext: NspEncodeContext,
): OpaqueXmlElement | undefined {
  switch (point.kind) {
    case 'signal':
      return projectSignal(point);
    case 'balise':
      return projectBalise(point);
    case 'speedChange':
      return projectSpeedChange(point);
    case 'curvePoint':
      return encodeFixtureEntry({ kind: 'curvePoint', entry: { ...point } }, nspContext);
    case 'protectionSection':
      return projectProtectionSection(point);
    case 'kilometreReference':
    case 'servicePoint':
      // KilometreReference lives under SP_ContextInformation; service points
      // never appear in the intermediate list here.
      return undefined;
  }
}

function projectSignal(point: SignalEntry): OpaqueXmlElement {
  const attributes = locationAttributes(point.localPositionMeters);
  if (point.systemDesignation !== undefined) {
    attributes.push({ name: 'systemDesignation', value: point.systemDesignation });
  }
  if (point.signalType !== undefined) {
    attributes.push({ name: 'signalType', value: point.signalType });
  }
  return element('Signal', attributes, []);
}

function projectBalise(point: BaliseEntry): OpaqueXmlElement {
  const attributes = locationAttributes(point.localPositionMeters);
  if (point.groupDesignation !== undefined) {
    attributes.push({ name: 'groupDesignation', value: point.groupDesignation });
  }
  if (point.number !== undefined) {
    attributes.push({ name: 'number', value: String(point.number) });
  }
  return element('Balise', attributes, []);
}

function projectSpeedChange(point: SpeedChangeEntry): OpaqueXmlElement {
  const attributes = locationAttributes(point.localPositionMeters);
  const children: OpaqueXmlElement[] = [];
  for (const speed of point.speeds ?? []) {
    const speedAttrs: { name: string; value: string }[] = [];
    if (speed.trainSeries !== undefined)
      speedAttrs.push({ name: 'trainSeries', value: speed.trainSeries });
    if (speed.speed !== undefined) speedAttrs.push({ name: 'speed', value: String(speed.speed) });
    children.push(element('v', speedAttrs, []));
  }
  return element(
    'SpeedChange',
    attributes,
    children.length > 0 ? [element('speeds', [], children)] : [],
  );
}

function projectProtectionSection(point: ProtectionSectionEntry): OpaqueXmlElement {
  const attributes = locationAttributes(point.localPositionMeters);
  if (point.designation !== undefined) {
    attributes.push({ name: 'designation', value: point.designation });
  }
  if (point.lengthMeters !== undefined) {
    attributes.push({ name: 'length', value: String(point.lengthMeters) });
  }
  return element('ProtectionSection', attributes, []);
}

function buildSpContextInformation(
  intermediates: readonly TimelinePoint[],
): OpaqueXmlElement | undefined {
  const children: OpaqueXmlElement[] = [];
  for (const point of intermediates) {
    if (point.kind !== 'kilometreReference') continue;
    children.push(projectKilometreReference(point));
  }
  if (children.length === 0) return undefined;
  return element('SP_ContextInformation', [], children);
}

function projectKilometreReference(point: KilometreReferenceEntry): OpaqueXmlElement {
  return element(
    'KilometreReferencePoint',
    locationAttributes(point.localPositionMeters),
    point.value === undefined
      ? []
      : [element('KM_Reference', [{ name: 'kmRef', value: String(point.value) }], [])],
  );
}

function buildZone(config: TrainConfig): OpaqueXmlElement {
  if (!config.infrastructureManagerId?.trim()) {
    throw new ProjectionError('Configure the infrastructure manager ID for SP_Zone.');
  }
  return element(
    'SP_Zone',
    [],
    [element('IM_ID', [], [{ kind: 'text', value: config.infrastructureManagerId }])],
  );
}

// ---------------------------------------------------------------------------
// TrainCharacteristics
// ---------------------------------------------------------------------------

function buildTrainCharacteristics(trainConfig: TrainConfig): TrainCharacteristics {
  const { major, minor } = trainConfig.versions.trainCharacteristics;
  const id = deterministicTrainCharacteristicsId(trainConfig);

  const opaqueChildren: OpaqueXmlNode[] = [];
  if (trainConfig.ruId !== undefined) {
    opaqueChildren.push(element('TC_RU_ID', [], [{ kind: 'text', value: trainConfig.ruId }]));
  }

  const featureAttrs: { name: string; value: string }[] = [
    { name: 'trainCategoryCode', value: trainConfig.brakeSeries.trainSeries },
    {
      name: 'brakedWeightPercentage',
      value: String(trainConfig.brakeSeries.brakedWeightPercentage),
    },
  ];
  if (trainConfig.trainLength !== undefined) {
    featureAttrs.push({ name: 'trainLength', value: String(trainConfig.trainLength) });
  }
  if (trainConfig.trainWeight !== undefined) {
    featureAttrs.push({ name: 'trainWeight', value: String(trainConfig.trainWeight) });
  }
  if (trainConfig.trainMaxSpeed !== undefined) {
    featureAttrs.push({ name: 'trainMaxSpeed', value: String(trainConfig.trainMaxSpeed) });
  }
  opaqueChildren.push(element('TC_Features', featureAttrs, []));

  return {
    id,
    majorVersion: String(major),
    minorVersion: String(minor),
    opaqueChildren,
  };
}

// ---------------------------------------------------------------------------
// JourneyProfile
// ---------------------------------------------------------------------------

function buildJourneyProfile(
  trainConfig: TrainConfig,
  servicePointGroups: readonly {
    readonly servicePoint: ServicePointEntry;
    readonly intermediates: readonly TimelinePoint[];
  }[],
  servicePointIds: readonly string[],
  trainCharacteristics: TrainCharacteristics,
  segments: readonly TimelineSegment[],
  timeline: readonly TimelinePoint[],
): JourneyProfile {
  const trainIdentification = buildTrainIdentification(trainConfig);

  const tcRef: TrainCharacteristicsRef = {
    targetId: trainCharacteristics.id,
    majorVersion: trainCharacteristics.majorVersion,
    minorVersion: trainCharacteristics.minorVersion,
    location: '0',
    opaqueChildren: trainCharacteristics.opaqueChildren?.filter(
      (node) =>
        node.kind === 'element' &&
        (node.name === 'TC_RU_ID' || node.name === 'teltsi_KeeperShortNameVKM'),
    ),
  };

  const spMajor = String(trainConfig.versions.segmentProfile.major);
  const spMinor = String(trainConfig.versions.segmentProfile.minor);
  const references: SegmentProfileReference[] = servicePointGroups.map((group, index) => ({
    targetId: servicePointIds[index],
    majorVersion: spMajor,
    minorVersion: spMinor,
    trainCharacteristicsRefs: index === 0 ? [tcRef] : [],
    opaqueChildren: [
      buildZone(trainConfig),
      ...(buildSprContextualChildren(
        group.servicePoint,
        segments,
        timeline,
        servicePointGroups.map((entry) => entry.servicePoint),
      ) ?? []),
    ],
  }));

  return {
    trainIdentification,
    segmentProfileReferences: references,
  };
}

function buildTrainIdentification(trainConfig: TrainConfig): OpaqueXmlElement {
  const otn = trainConfig.trainIdentification.otn;
  const otnElement = element(
    'OTN_ID',
    [],
    [
      element('teltsi_Company', [], [{ kind: 'text', value: otn.company }]),
      element(
        'teltsi_OperationalTrainNumber',
        [],
        [{ kind: 'text', value: otn.operationalTrainNumber }],
      ),
      element('teltsi_StartDate', [], [{ kind: 'text', value: otn.startDate }]),
    ],
  );
  return element('TrainIdentification', [], [otnElement]);
}

function buildSprContextualChildren(
  servicePoint: ServicePointEntry,
  segments: readonly TimelineSegment[],
  timeline: readonly TimelinePoint[],
  orderedServicePoints: readonly ServicePointEntry[],
): readonly OpaqueXmlNode[] | undefined {
  const children: OpaqueXmlNode[] = [];

  for (const segment of segments) {
    if (segment.kind !== 'additionalSpeedRestriction') continue;
    const projection = projectAsrForServicePoint(segment, servicePoint, timeline);
    if (projection) children.push(projection);
  }

  const bracketGroups = bracketStationGroupsOf(timeline, segments);
  for (const group of bracketGroups) {
    if (!group.servicePoints.some((candidate) => candidate.id === servicePoint.id)) continue;
    const start = group.servicePoints[0];
    const end = group.servicePoints[group.servicePoints.length - 1];
    if (!start || !end) continue;
    children.push(
      element(
        'JP_ContextInformation',
        [],
        [
          element(
            'BracketStation',
            [
              { name: 'startSpr', value: locationLabel(start, orderedServicePoints) },
              { name: 'endSpr', value: locationLabel(end, orderedServicePoints) },
            ],
            [],
          ),
        ],
      ),
    );
  }

  return children.length > 0 ? children : undefined;
}

function projectAsrForServicePoint(
  segment: Extract<TimelineSegment, { kind: 'additionalSpeedRestriction' }>,
  servicePoint: ServicePointEntry,
  timeline: readonly TimelinePoint[],
): OpaqueXmlElement | undefined {
  const startIndex = timeline.findIndex((point) => point.id === segment.startPointId);
  const endIndex = timeline.findIndex((point) => point.id === segment.endPointId);
  if (startIndex === -1 || endIndex === -1) return undefined;
  const [from, to] = startIndex <= endIndex ? [startIndex, endIndex] : [endIndex, startIndex];
  const spIndex = timeline.findIndex((point) => point.id === servicePoint.id);
  if (spIndex === -1) return undefined;

  // Determine the next service point to bound this SP's slice.
  let nextSpIndex = timeline.length;
  for (let i = spIndex + 1; i < timeline.length; i += 1) {
    if (timeline[i].kind === 'servicePoint') {
      nextSpIndex = i;
      break;
    }
  }
  // The ASR affects this SP when its range intersects [spIndex, nextSpIndex).
  if (to < spIndex || from >= nextSpIndex) return undefined;

  const startLocation = asrLocation(timeline[Math.max(from, spIndex)]);
  const endLocation = asrLocation(timeline[Math.min(to, nextSpIndex - 1)]);

  const attrs: { name: string; value: string }[] = [];
  if (startLocation !== undefined) attrs.push({ name: 'startLocation', value: startLocation });
  if (endLocation !== undefined) attrs.push({ name: 'endLocation', value: endLocation });
  if (segment.speed !== undefined) attrs.push({ name: 'speed', value: String(segment.speed) });
  if (segment.reason !== undefined) attrs.push({ name: 'reason', value: segment.reason });
  // startEndQualifier: 'startEnd' when both endpoints live in this SP,
  // 'start' when only the start does, 'end' when only the end does.
  const qualifier =
    from >= spIndex && to < nextSpIndex ? 'startEnd' : from >= spIndex ? 'start' : 'end';
  attrs.push({ name: 'startEndQualifier', value: qualifier });
  return element('TemporaryConstraints', attrs, []);
}

function asrLocation(point: TimelinePoint): string | undefined {
  const first = point.localPositionMeters;
  return first === undefined ? undefined : String(first);
}

function locationLabel(
  servicePoint: ServicePointEntry,
  ordered: readonly ServicePointEntry[],
): string {
  const index = ordered.findIndex((candidate) => candidate.id === servicePoint.id);
  return index === -1 ? (servicePoint.abbreviation ?? '') : String(index);
}

// ---------------------------------------------------------------------------
// Small element/attribute helpers
// ---------------------------------------------------------------------------

function element(
  name: string,
  attributes: readonly { readonly name: string; readonly value: string }[],
  children: readonly OpaqueXmlNode[],
): OpaqueXmlElement {
  return { kind: 'element', name, attributes, children };
}

function locationAttributes(first: number | undefined): { name: string; value: string }[] {
  if (first === undefined) return [];
  return [{ name: 'location', value: String(first) }];
}
