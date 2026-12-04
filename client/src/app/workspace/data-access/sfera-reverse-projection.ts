// SFERA → fixture reverse projection.
//
// Pure function that takes an already-parsed SFERA journey (JourneyProfile +
// SegmentProfile library + TrainCharacteristics library) and attempts to
// convert it into a `FixtureJourney`. SFERA shapes that do not fit surface a
// discriminated `advanced-only` result with a specific reason; the shell
// uses that to open the Advanced view untouched.
//
// Shape rules follow the `1513_OL_ZUE` reference fixture:
// - TimingPoints become service rows; location names are associated only by
//   explicit identity. Coincident kilometre references enrich those rows.
// - every SPR targets exactly one SP in the library and every SP is referenced
// - exactly one TCRef in the whole JourneyProfile, on the first SPR, at
//   `location="0"`, and the TC library has exactly one TC that matches it
// - every `NetworkSpecificPoint` inside an SP has a codec row (ticket 025) or
//   round-trips through the opaque fallback — never throws.
//
// Retain the complete source journey and an editable baseline. Projection
// patches changed fields into those source trees instead of rebuilding them;
// warnings describe content that remains editable only in Advanced mode.

import {
  createEmptyFixture,
  type BrakeSeriesSelection,
  type FixtureJourney,
  type Journey,
  type JourneyProfile,
  type OpaqueXmlElement,
  type OpaqueXmlNode,
  type SegmentProfile,
  type SegmentProfileReference,
  type ServicePointEntry,
  type TimelinePoint,
  type TimelinePointId,
  type TrainCharacteristics,
  type TrainConfig,
} from '../domain';
import { decodeNspEnvelope, groupNameOf, type DecodedNsp } from './sfera-nsp-codec';
import { readImportedRanges } from './imported-range-segments';

export type ReverseProjectionReason =
  | 'TCRefNotOnFirstSpr'
  | 'MultipleTrainCharacteristics'
  | 'SpWithoutServicePoint'
  | 'UnresolvedSpReference'
  | 'UnexpectedJpChildren'
  | 'RepeatedSegmentOccurrence';

export interface ReverseProjectionWarning {
  readonly kind: string;
  readonly targetId?: string;
  readonly message: string;
}

export type ReverseProjectionResult =
  | {
      readonly outcome: 'fixture';
      readonly fixture: FixtureJourney;
      readonly warnings: readonly ReverseProjectionWarning[];
    }
  | {
      readonly outcome: 'advanced-only';
      readonly reason: ReverseProjectionReason;
      readonly offendingId?: string;
      readonly journey: Journey;
    };

export function reverseProjectSferaToFixture(journey: Journey): ReverseProjectionResult {
  const { journeyProfile, segmentProfiles, trainCharacteristics } = journey;

  // An empty JP is a valid empty fixture. Short-circuit before the TCRef /
  // TC-library guards so mode switching works when there is nothing to edit
  // yet (e.g. starting fresh, then flipping to Advanced and back).
  if (journeyProfile.segmentProfileReferences.length === 0 && segmentProfiles.length === 0) {
    const fixture = createEmptyFixture();
    if (
      trainCharacteristics.length ||
      journeyProfile.trainIdentification ||
      journeyProfile.opaqueChildren?.length ||
      journeyProfile.opaqueAttributes?.length ||
      journeyProfile.status ||
      journeyProfile.version
    ) {
      fixture.trainConfig.sourceDocument = {
        journey: structuredClone(journey),
        baseline: structuredClone(fixture),
      };
    }
    return { outcome: 'fixture', fixture, warnings: [] };
  }

  const unexpected = findUnexpectedJpChildren(journeyProfile);
  if (unexpected) {
    return {
      outcome: 'advanced-only',
      reason: 'UnexpectedJpChildren',
      offendingId: unexpected,
      journey,
    };
  }

  const tcRefCheck = requireSingleTcRefOnFirstSpr(journeyProfile);
  if (tcRefCheck.outcome === 'advanced-only') return { ...tcRefCheck, journey };

  if (trainCharacteristics.length !== 1) {
    return {
      outcome: 'advanced-only',
      reason: 'MultipleTrainCharacteristics',
      offendingId: String(trainCharacteristics.length),
      journey,
    };
  }
  const singleTc = trainCharacteristics[0];
  if (singleTc.id !== tcRefCheck.tcRefTargetId) {
    return {
      outcome: 'advanced-only',
      reason: 'MultipleTrainCharacteristics',
      offendingId: singleTc.id,
      journey,
    };
  }

  const spById = new Map<string, SegmentProfile>();
  for (const sp of segmentProfiles) {
    if (sp.id !== undefined) spById.set(sp.id, sp);
  }
  const resolvedProfiles: SegmentProfile[] = [];
  for (const spr of journeyProfile.segmentProfileReferences) {
    if (spr.targetId === undefined || !spById.has(spr.targetId)) {
      return {
        outcome: 'advanced-only',
        reason: 'UnresolvedSpReference',
        offendingId: spr.targetId,
        journey,
      };
    }
    resolvedProfiles.push(spById.get(spr.targetId) as SegmentProfile);
  }
  if (new Set(resolvedProfiles).size !== resolvedProfiles.length) {
    return { outcome: 'advanced-only', reason: 'RepeatedSegmentOccurrence', journey };
  }
  if (resolvedProfiles.length !== segmentProfiles.length) {
    return {
      outcome: 'advanced-only',
      reason: 'UnresolvedSpReference',
      offendingId: '',
      journey,
    };
  }

  const idGenerator = new IdGenerator();
  const warnings: ReverseProjectionWarning[] = [];
  const timeline: TimelinePoint[] = [];
  for (const sp of resolvedProfiles) {
    const children = (sp.opaqueChildren ?? []) as readonly OpaqueXmlNode[];
    const spPointsElement = firstElement(children, 'SP_Points');
    const spAreasElement = firstElement(children, 'SP_Areas');
    const servicePoint = buildServicePointFromSp(sp, spPointsElement, spAreasElement, idGenerator);
    if (!servicePoint) {
      return {
        outcome: 'advanced-only',
        reason: 'SpWithoutServicePoint',
        offendingId: sp.id,
        journey,
      };
    }
    const profileIndex = segmentProfiles.indexOf(sp);
    const timingPoint = spPointsElement && firstElement(spPointsElement.children, 'TimingPoint');
    servicePoint.segmentLengthMeters = sp.lengthMeters;
    servicePoint.source = {
      profileIndex,
      path: timingPoint
        ? [children.indexOf(spPointsElement!), spPointsElement!.children.indexOf(timingPoint)]
        : [],
      areaPath: servicePoint.source?.areaPath?.map((index, depth) =>
        depth === 0 ? children.indexOf(spAreasElement!) : index,
      ),
      kilometrePaths: [],
    };
    const occurrence: TimelinePoint[] = [servicePoint];
    const add = (point: TimelinePoint, container: OpaqueXmlElement) => {
      point.owningServicePointId = servicePoint.id;
      if (point.source)
        point.source = {
          ...point.source,
          profileIndex,
          path: [children.indexOf(container), ...point.source.path],
          areaPath: point.source.areaPath
            ? [children.indexOf(spAreasElement!), point.source.areaPath[1]]
            : undefined,
        };
      const matching =
        point.kind === 'kilometreReference' && point.localPositionMeters !== undefined
          ? occurrence.filter(
              (candidate) =>
                candidate.kind === 'servicePoint' &&
                candidate.localPositionMeters === point.localPositionMeters,
            )
          : [];
      if (matching.length === 1) {
        const target = matching[0];
        (target.source!.kilometrePaths ??= []).push(point.source!.path);
        target.kilometre.push(...point.kilometre);
      } else occurrence.push(point);
    };
    if (spPointsElement) {
      for (const point of decodeSpPoints(
        spPointsElement,
        idGenerator,
        warnings,
        sp.id,
        sp,
        spAreasElement,
      ))
        add(point, spPointsElement);
    }
    const contextElement = firstElement(children, 'SP_ContextInformation');
    if (contextElement) {
      for (const point of decodeContextInformation(contextElement, idGenerator))
        add(point, contextElement);
    }
    occurrence.sort(
      (a, b) => (a.localPositionMeters ?? Infinity) - (b.localPositionMeters ?? Infinity),
    );
    timeline.push(...occurrence);
    collectAreaWarnings(children, sp.id, warnings);
  }

  const trainConfig = buildTrainConfig(journeyProfile, singleTc, warnings);
  trainConfig.versions.segmentProfile = {
    major: Number(resolvedProfiles[0].majorVersion ?? 3),
    minor: Number(resolvedProfiles[0].minorVersion ?? 0),
  };
  const fixture: FixtureJourney = {
    trainConfig,
    timeline,
    segments: readImportedRanges(journey, timeline),
  };

  for (const spr of journeyProfile.segmentProfileReferences) {
    collectSprWarnings(spr, warnings);
  }

  fixture.trainConfig.sourceDocument = {
    journey: structuredClone(journey),
    baseline: structuredClone(fixture),
  };
  return { outcome: 'fixture', fixture, warnings };
}

/**
 * Collapse warnings into a short list grouped by `kind`, preserving the
 * first message and listing the affected ids. Keeps the status bar / import
 * toast readable when a real SFERA bundle produces hundreds of warnings.
 */
export function summariseWarnings(
  warnings: readonly ReverseProjectionWarning[],
): ReverseProjectionWarning[] {
  const byKind = new Map<string, { message: string; targets: string[] }>();
  for (const warning of warnings) {
    const bucket = byKind.get(warning.kind) ?? { message: warning.message, targets: [] };
    if (warning.targetId !== undefined && !bucket.targets.includes(warning.targetId)) {
      bucket.targets.push(warning.targetId);
    }
    byKind.set(warning.kind, bucket);
  }
  const out: ReverseProjectionWarning[] = [];
  for (const [kind, { message, targets }] of byKind) {
    out.push({
      kind,
      message:
        targets.length === 0
          ? message
          : `${describeKind(kind)} (${targets.length} affected: ${targets.slice(0, 5).join(', ')}${
              targets.length > 5 ? `, …` : ''
            })`,
    });
  }
  return out;
}

function describeKind(kind: string): string {
  switch (kind) {
    case 'UnmodelledSpPoint':
      return 'Unmodelled <SP_Points> child elements';
    case 'OpaqueNetworkSpecificPoint':
      return 'Opaque NetworkSpecificPoint groups preserved';
    case 'UnmodelledStationNsp':
      return 'Unmodelled station-scoped NSPs preserved';
    case 'SegmentReconstructionSkipped':
      return 'SPR context not yet reconstructed as segments';
    case 'MissingTcFeatures':
      return 'TC without <TC_Features>';
    default:
      return kind;
  }
}

// ---------------------------------------------------------------------------
// Guards
// ---------------------------------------------------------------------------

function findUnexpectedJpChildren(journeyProfile: JourneyProfile): string | undefined {
  for (const child of journeyProfile.opaqueChildren ?? []) {
    if (child.kind !== 'element') continue;
    if (child.name === 'AlternativeItinerary' || child.name === 'teltsi_InterruptionPoint') {
      return child.name;
    }
  }
  return undefined;
}

function requireSingleTcRefOnFirstSpr(journeyProfile: JourneyProfile):
  | { readonly outcome: 'ok'; readonly tcRefTargetId: string | undefined }
  | {
      readonly outcome: 'advanced-only';
      readonly reason: ReverseProjectionReason;
      readonly offendingId?: string;
    } {
  let total = 0;
  for (const spr of journeyProfile.segmentProfileReferences) {
    total += spr.trainCharacteristicsRefs.length;
  }
  const firstSpr = journeyProfile.segmentProfileReferences[0];
  const firstHasExactlyOne = firstSpr?.trainCharacteristicsRefs.length === 1;
  const firstLocationOk =
    firstHasExactlyOne &&
    (firstSpr.trainCharacteristicsRefs[0].location === undefined ||
      firstSpr.trainCharacteristicsRefs[0].location === '0');
  if (total !== 1 || !firstHasExactlyOne || !firstLocationOk) {
    return { outcome: 'advanced-only', reason: 'TCRefNotOnFirstSpr' };
  }
  return {
    outcome: 'ok',
    tcRefTargetId: firstSpr.trainCharacteristicsRefs[0].targetId,
  };
}

// ---------------------------------------------------------------------------
// Service point / timeline extraction
// ---------------------------------------------------------------------------

function buildServicePointFromSp(
  sp: SegmentProfile,
  spPoints: OpaqueXmlElement | undefined,
  spAreas: OpaqueXmlElement | undefined,
  idGenerator: IdGenerator,
): ServicePointEntry | undefined {
  // Preferred shape (real SFERA): `<TimingPoint TP_ID="..." location="..."/>`
  // inside `SP_Points`, with the operational name and abbreviation in the
  // enclosing `<TAF_TAP_Location>` block.
  const timingPoint = spPoints ? firstElement(spPoints.children, 'TimingPoint') : undefined;
  const reference = timingPoint && firstElement(timingPoint.children, 'TAF_TAP_LocationReference');
  const identity = (element: OpaqueXmlElement) =>
    ['teltsi_CountryCodeISO', 'teltsi_LocationPrimaryCode', 'teltsi_LocationSubsidiaryCode']
      .map((key) => childText(element, key) ?? '')
      .join('|');
  const matches =
    reference && spAreas
      ? spAreas.children.filter((node): node is OpaqueXmlElement => {
          if (node.kind !== 'element' || node.name !== 'TAF_TAP_Location') return false;
          const ident = firstElement(node.children, 'TAF_TAP_LocationIdent');
          return !!ident && identity(ident) === identity(reference) && identity(reference) !== '||';
        })
      : [];
  const tafTapLocation = matches.length === 1 ? matches[0] : undefined;
  const identification = tafTapLocation
    ? firstElement(tafTapLocation.children, 'TAF_TAP_LocationIdent')
    : undefined;

  const abbreviation =
    (tafTapLocation ? attrOf(tafTapLocation, 'TAF_TAP_location_abbreviation') : undefined) ??
    (identification ? attrOf(identification, 'abbreviation') : undefined) ??
    (timingPoint
      ? (attrOf(timingPoint, 'TP_abbreviation') ?? attrOf(timingPoint, 'TP_ID'))
      : undefined) ??
    sp.name ??
    undefined;

  const name =
    (identification ? childText(identification, 'teltsi_PrimaryLocationName') : undefined) ??
    (identification ? attrOf(identification, 'name') : undefined) ??
    (timingPoint ? attrOf(timingPoint, 'TP_ID') : undefined) ??
    sp.name ??
    undefined;

  if (!timingPoint && !tafTapLocation) return undefined;

  return {
    id: idGenerator.next(),
    kind: 'servicePoint',
    kilometre: [],
    localPositionMeters: timingPoint ? parseKilometreList(timingPoint)[0] : undefined,
    locationAssociation:
      reference && matches.length !== 1 ? (matches.length ? 'ambiguous' : 'unresolved') : undefined,
    source: tafTapLocation
      ? { profileIndex: -1, path: [], areaPath: [0, spAreas!.children.indexOf(tafTapLocation)] }
      : undefined,
    abbreviation,
    name,
  };
}

function decodeSpPoints(
  spPoints: OpaqueXmlElement,
  idGenerator: IdGenerator,
  warnings: ReverseProjectionWarning[],
  spId: string | undefined,
  sp?: SegmentProfile,
  spAreas?: OpaqueXmlElement,
): TimelinePoint[] {
  const points: TimelinePoint[] = [];
  let firstTimingPointSeen = false;
  for (const [childIndex, child] of spPoints.children.entries()) {
    if (child.kind !== 'element') continue;
    const before = points.length;
    switch (child.name) {
      case 'TimingPoint':
        // The first TimingPoint is the SP's own service point, already
        // materialised by buildServicePointFromSp. Additional TimingPoints
        // are rare but harmless to flag.
        if (!firstTimingPointSeen) {
          firstTimingPointSeen = true;
        } else {
          if (sp) {
            const additional = buildServicePointFromSp(
              sp,
              { ...spPoints, children: [child] },
              spAreas,
              idGenerator,
            );
            if (additional) {
              additional.segmentLengthMeters = sp.lengthMeters;
              points.push(additional);
            }
          }
        }
        break;
      case 'Signal': {
        const signalId = firstElement(child.children, 'Signal_ID');
        const characteristics = firstElement(child.children, 'SignalPhysicalCharacteristics');
        const location = signalId ? attrOf(signalId, 'location') : attrOf(child, 'location');
        const parsedLocation = location === undefined ? [] : parseNumericList(location);
        points.push({
          id: idGenerator.next(),
          kind: 'signal',
          kilometre: [],
          localPositionMeters: parsedLocation[0],
          systemDesignation:
            (signalId ? attrOf(signalId, 'signal_ID_Physical') : undefined) ??
            (characteristics ? attrOf(characteristics, 'visualIdentifier') : undefined) ??
            attrOf(child, 'systemDesignation') ??
            undefined,
          signalType:
            attrOf(child, 'signalType') ?? childText(child, 'SignalFunction') ?? undefined,
        });
        break;
      }
      case 'Balise': {
        const baliseId = firstElement(child.children, 'Balise_ID');
        const location = baliseId ? attrOf(baliseId, 'location') : attrOf(child, 'location');
        const parsedLocation = location === undefined ? [] : parseNumericList(location);
        const number =
          attrOf(child, 'number') ?? (baliseId ? attrOf(baliseId, 'number') : undefined);
        points.push({
          id: idGenerator.next(),
          kind: 'balise',
          kilometre: [],
          localPositionMeters: parsedLocation[0],
          groupDesignation:
            attrOf(child, 'groupDesignation') ??
            (baliseId ? attrOf(baliseId, 'groupDesignation') : undefined) ??
            undefined,
          number: number === undefined ? undefined : Number(number),
        });
        break;
      }
      case 'SpeedChange':
        points.push({
          id: idGenerator.next(),
          kind: 'speedChange',
          kilometre: [],
          localPositionMeters: parseKilometreList(child)[0],
          speeds: parseSpeedList(child),
        });
        break;
      case 'ProtectionSection': {
        const length = attrOf(child, 'length');
        points.push({
          id: idGenerator.next(),
          kind: 'protectionSection',
          kilometre: [],
          localPositionMeters: parseKilometreList(child)[0],
          designation: attrOf(child, 'designation') ?? undefined,
          lengthMeters: length === undefined ? undefined : Number(length),
        });
        break;
      }
      case 'NetworkSpecificPoint': {
        const decoded = decodeNspEnvelope(child);
        const point = nspToTimelinePoint(decoded, idGenerator, child, warnings, spId);
        if (point) points.push(point);
        break;
      }
      default:
        warnings.push({
          kind: 'UnmodelledSpPoint',
          targetId: spId,
          message: `SP "${spId ?? '?'}" has an unmodelled point element <${child.name}>.`,
        });
    }
    if (points.length > before)
      points[points.length - 1].source = {
        ...points[points.length - 1].source,
        profileIndex: -1,
        path: [childIndex],
      };
  }
  return points;
}

function decodeContextInformation(
  element: OpaqueXmlElement,
  idGenerator: IdGenerator,
): TimelinePoint[] {
  const points: TimelinePoint[] = [];
  for (const [childIndex, child] of element.children.entries()) {
    if (child.kind !== 'element') continue;
    if (child.name === 'KilometreReferencePoint') {
      const kmReference = firstElement(child.children, 'KM_Reference');
      const value =
        (kmReference ? attrOf(kmReference, 'kmRef') : undefined) ?? attrOf(child, 'value');
      points.push({
        id: idGenerator.next(),
        kind: 'kilometreReference',
        kilometre: value === undefined ? [] : [Number(value)],
        localPositionMeters: parseKilometreList(child)[0],
        source: { profileIndex: -1, path: [childIndex] },
        value: value === undefined ? undefined : Number(value),
      });
    }
  }
  return points;
}

function nspToTimelinePoint(
  decoded: DecodedNsp,
  idGenerator: IdGenerator,
  envelope: OpaqueXmlElement,
  warnings: ReverseProjectionWarning[],
  spId: string | undefined,
): TimelinePoint | undefined {
  if (decoded.kind === 'curvePoint') {
    const envelopeKilometre = parseKilometreList(envelope);
    const existing = decoded.entry.kilometre;
    return {
      ...decoded.entry,
      kilometre: existing,
      localPositionMeters: decoded.entry.localPositionMeters ?? envelopeKilometre[0],
      id: idGenerator.next(),
    };
  }
  const groupName = groupNameOf(envelope) ?? 'unknown';
  warnings.push({
    kind: 'OpaqueNetworkSpecificPoint',
    targetId: spId,
    message: `SP "${spId ?? '?'}" has an opaque NetworkSpecificPoint "${groupName}".`,
  });
  return undefined;
}

function collectAreaWarnings(
  children: readonly OpaqueXmlNode[],
  spId: string | undefined,
  warnings: ReverseProjectionWarning[],
): void {
  const spAreas = firstElement(children, 'SP_Areas');
  if (!spAreas) return;
  const tafTapLocation = firstElement(spAreas.children, 'TAF_TAP_Location');
  if (!tafTapLocation) return;
  for (const child of tafTapLocation.children) {
    if (child.kind !== 'element') continue;
    if (child.name === 'TAF_TAP_Location_NSP') {
      const groupName = groupNameOf(child) ?? 'unknown';
      warnings.push({
        kind: 'UnmodelledStationNsp',
        targetId: spId,
        message: `SP "${spId ?? '?'}" station block has an NSP "${groupName}" not yet modelled in the fixture.`,
      });
    }
  }
}

function collectSprWarnings(
  spr: SegmentProfileReference,
  warnings: ReverseProjectionWarning[],
): void {
  for (const child of spr.opaqueChildren ?? []) {
    if (child.kind !== 'element') continue;
    if (child.name === 'JP_ContextInformation' || child.name === 'TemporaryConstraints') {
      warnings.push({
        kind: 'SegmentReconstructionSkipped',
        targetId: spr.targetId,
        message: `SPR "${spr.targetId ?? '?'}" carries <${child.name}>; segments are not reconstructed in the MVP.`,
      });
    }
  }
}

// ---------------------------------------------------------------------------
// TrainConfig
// ---------------------------------------------------------------------------

function buildTrainConfig(
  journeyProfile: JourneyProfile,
  tc: TrainCharacteristics,
  warnings: ReverseProjectionWarning[],
): TrainConfig {
  const empty = createEmptyFixture().trainConfig;
  const otn = extractOtn(journeyProfile) ?? empty.trainIdentification.otn;
  const ruId = firstTextChild(
    firstElement((tc.opaqueChildren ?? []) as readonly OpaqueXmlNode[], 'TC_RU_ID'),
  );
  const features = firstElement(
    (tc.opaqueChildren ?? []) as readonly OpaqueXmlNode[],
    'TC_Features',
  );
  const brakeSeries: BrakeSeriesSelection = {
    trainSeries: features ? (attrOf(features, 'trainCategoryCode') ?? '') : '',
    brakedWeightPercentage: features ? Number(attrOf(features, 'brakedWeightPercentage') ?? 0) : 0,
  };

  const trainLength = features ? attrOf(features, 'trainLength') : undefined;
  const trainWeight = features ? attrOf(features, 'trainWeight') : undefined;
  const trainMaxSpeed = features ? attrOf(features, 'trainMaxSpeed') : undefined;

  const versions = {
    segmentProfile: {
      major: Number(tc.majorVersion ?? empty.versions.segmentProfile.major),
      minor: Number(tc.minorVersion ?? empty.versions.segmentProfile.minor),
    },
    trainCharacteristics: {
      major: Number(tc.majorVersion ?? empty.versions.trainCharacteristics.major),
      minor: Number(tc.minorVersion ?? empty.versions.trainCharacteristics.minor),
    },
  };

  if (!features) {
    warnings.push({
      kind: 'MissingTcFeatures',
      targetId: tc.id,
      message: `TC "${tc.id ?? '?'}" has no <TC_Features>; brake series defaults to an empty selection.`,
    });
  }

  return {
    trainIdentification: { otn },
    brakeSeries,
    availableBrakeSeries: [],
    trainLength: trainLength === undefined ? undefined : Number(trainLength),
    trainWeight: trainWeight === undefined ? undefined : Number(trainWeight),
    trainMaxSpeed: trainMaxSpeed === undefined ? undefined : Number(trainMaxSpeed),
    ruId: ruId ?? undefined,
    versions,
  };
}

function extractOtn(
  journeyProfile: JourneyProfile,
): { company: string; operationalTrainNumber: string; startDate: string } | undefined {
  const trainIdentification = journeyProfile.trainIdentification;
  if (!trainIdentification) return undefined;
  const otn = firstElement(trainIdentification.children, 'OTN_ID');
  if (!otn) return undefined;
  return {
    company:
      attrOf(otn, 'OTN_Company') ??
      childText(otn, 'teltsi_Company') ??
      childText(otn, 'OTN_Company') ??
      '',
    operationalTrainNumber:
      attrOf(otn, 'OTN_OperationalTrainNumber') ??
      childText(otn, 'teltsi_OperationalTrainNumber') ??
      childText(otn, 'OTN_OperationalTrainNumber') ??
      '',
    startDate:
      attrOf(otn, 'OTN_StartDate') ??
      childText(otn, 'teltsi_StartDate') ??
      childText(otn, 'OTN_StartDate') ??
      '',
  };
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

class IdGenerator {
  #counter = 0;
  next(): TimelinePointId {
    this.#counter += 1;
    return `tp-${this.#counter}` as TimelinePointId;
  }
}

function firstElement(nodes: readonly OpaqueXmlNode[], name: string): OpaqueXmlElement | undefined {
  for (const node of nodes) {
    if (node.kind === 'element' && node.name === name) return node;
  }
  return undefined;
}

function firstTextChild(element: OpaqueXmlElement | undefined): string | undefined {
  if (!element) return undefined;
  for (const child of element.children) {
    if (child.kind === 'text' && child.value.trim().length > 0) return child.value.trim();
  }
  return undefined;
}

function childText(element: OpaqueXmlElement, name: string): string | undefined {
  const match = firstElement(element.children, name);
  return firstTextChild(match);
}

function attrOf(element: OpaqueXmlElement, name: string): string | undefined {
  for (const attribute of element.attributes) {
    if (attribute.name === name) return attribute.value;
  }
  return undefined;
}

function parseKilometreList(element: OpaqueXmlElement): number[] {
  const location = attrOf(element, 'location');
  if (location === undefined) return [];
  return parseNumericList(location);
}

function parseNumericList(value: string): number[] {
  const trimmed = value.trim();
  if (trimmed === '') return [];
  const parsed = Number(trimmed);
  return Number.isNaN(parsed) ? [] : [parsed];
}

function parseSpeedList(element: OpaqueXmlElement): { trainSeries?: string; speed?: number }[] {
  const speeds = firstElement(element.children, 'speeds');
  if (!speeds) return [];
  const out: { trainSeries?: string; speed?: number }[] = [];
  for (const child of speeds.children) {
    if (child.kind !== 'element' || child.name !== 'v') continue;
    const trainSeries = attrOf(child, 'trainSeries');
    const speedRaw = attrOf(child, 'speed');
    const value: { trainSeries?: string; speed?: number } = {};
    if (trainSeries !== undefined) value.trainSeries = trainSeries;
    if (speedRaw !== undefined) {
      const parsed = Number(speedRaw);
      if (!Number.isNaN(parsed)) value.speed = parsed;
    }
    out.push(value);
  }
  return out;
}
