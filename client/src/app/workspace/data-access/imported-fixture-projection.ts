import type { FixtureJourney, Journey, OpaqueXmlElement, OpaqueXmlNode } from '../domain';
import { projectImportedRanges } from './imported-range-segments';

/** Patch only explicitly edited fields into retained source trees. Never regenerate imported XML. */
export function projectImportedFixture(fixture: FixtureJourney): Journey {
  const source = fixture.trainConfig.sourceDocument!;
  const baseline = source.baseline;
  const journey = structuredClone(source.journey);
  const fail = (detail: string): never => {
    throw new Error(
      `${detail} is not supported for imported journeys in Guided mode. Use Full SFERA mode; the original documents have been retained.`,
    );
  };
  projectImportedRanges(fixture, journey);
  if (
    fixture.timeline.length !== baseline.timeline.length ||
    fixture.timeline.some(
      (point) => !baseline.timeline.some((original) => original.id === point.id),
    )
  ) {
    fail('Adding or deleting points');
  }
  for (const point of fixture.timeline) {
    const original = baseline.timeline.find((candidate) => candidate.id === point.id)!;
    if (equal(point, original)) continue;
    if (
      point.kind !== original.kind ||
      point.owningServicePointId !== original.owningServicePointId ||
      !equal(point.source, original.source)
    )
      fail('Changing point ownership or kind');
    const binding = original.source;
    if (!binding?.path.length) fail('Editing a point without a source address');
    const profile = journey.segmentProfiles[binding!.profileIndex];
    const allowed = new Set(['localPositionMeters']);
    const update = (operation: (node: OpaqueXmlElement) => OpaqueXmlElement) => {
      profile.opaqueChildren = patchAt(profile.opaqueChildren ?? [], binding!.path, operation);
    };
    if (point.localPositionMeters !== original.localPositionMeters) {
      const position = point.localPositionMeters;
      if (
        position === undefined ||
        !Number.isInteger(position) ||
        position < 0 ||
        (profile.lengthMeters !== undefined && position > profile.lengthMeters)
      ) {
        throw new Error('Enter a whole-metre local position within the owning segment.');
      }
      update((node) => {
        const nested = node.children.findIndex(
          (child) =>
            child.kind === 'element' && (child.name === 'Signal_ID' || child.name === 'Balise_ID'),
        );
        return nested < 0
          ? attribute(node, 'location', String(position))
          : {
              ...node,
              children: patchAt(node.children, [nested], (id) =>
                attribute(id, 'location', String(position)),
              ),
            };
      });
    }
    if (point.kind === 'servicePoint' && original.kind === 'servicePoint') {
      ['name', 'abbreviation', 'segmentLengthMeters'].forEach((key) => allowed.add(key));
      if (point.segmentLengthMeters !== original.segmentLengthMeters) {
        const length = point.segmentLengthMeters;
        if (length === undefined || !Number.isInteger(length) || length < 0)
          throw new Error('Enter an explicit non-negative segment length in metres.');
        if (
          fixture.timeline.some(
            (entry) =>
              (entry.id === point.id || entry.owningServicePointId === point.id) &&
              entry.localPositionMeters !== undefined &&
              entry.localPositionMeters > length,
          )
        )
          throw new Error('Segment length is shorter than its positioned content.');
        profile.lengthMeters = length;
      }
      if (point.name !== original.name || point.abbreviation !== original.abbreviation) {
        if (binding!.areaPath) {
          profile.opaqueChildren = patchAt(
            profile.opaqueChildren ?? [],
            binding!.areaPath,
            (area) => {
              let result = area;
              if (point.abbreviation !== original.abbreviation)
                result = attribute(result, 'TAF_TAP_location_abbreviation', point.abbreviation);
              if (point.name !== original.name)
                result = childElement(result, 'TAF_TAP_LocationIdent', (ident) =>
                  textChild(ident, 'teltsi_PrimaryLocationName', point.name),
                );
              return result;
            },
          );
        } else {
          if (point.name !== original.name) profile.name = point.name;
          if (point.abbreviation !== original.abbreviation)
            update((node) => attribute(node, 'TP_abbreviation', point.abbreviation));
        }
      }
    } else if (point.kind === 'kilometreReference' && original.kind === 'kilometreReference') {
      allowed.add('value');
      allowed.add('kilometre');
      if (point.value !== undefined && !Number.isFinite(point.value))
        throw new Error('Enter finite railway kilometrage.');
      if (point.value !== original.value)
        update((node) =>
          childElement(node, 'KM_Reference', (km) =>
            attribute(km, 'kmRef', point.value === undefined ? undefined : String(point.value)),
          ),
        );
    } else if (point.kind === 'signal' && original.kind === 'signal') {
      allowed.add('systemDesignation');
      allowed.add('signalType');
      if (point.systemDesignation !== original.systemDesignation)
        update((node) => {
          if (
            node.children.some((child) => child.kind === 'element' && child.name === 'Signal_ID')
          ) {
            return childElement(node, 'Signal_ID', (id) =>
              attribute(id, 'signal_ID_Physical', point.systemDesignation),
            );
          }
          return attribute(node, 'systemDesignation', point.systemDesignation);
        });
      if (point.signalType !== original.signalType)
        update((node) => textChild(node, 'SignalFunction', point.signalType));
    }
    for (const key of new Set([...Object.keys(point), ...Object.keys(original)])) {
      if (!allowed.has(key) && !equal(field(point, key), field(original, key)))
        fail(`Editing ${key}`);
    }
  }
  const { sourceDocument: _source, ...config } = fixture.trainConfig;
  void _source;
  const originalConfig = baseline.trainConfig;
  for (const key of Object.keys(config)) {
    if (equal(field(config, key), field(originalConfig, key))) continue;
    if (key === 'availableBrakeSeries') continue; // Authoring-only library.
    if (key === 'trainIdentification') {
      if (!equal(config.trainIdentification.tafTap, originalConfig.trainIdentification.tafTap))
        fail('Editing TAF/TAP identification');
      const train = journey.journeyProfile.trainIdentification;
      if (!train) fail('Creating train identification');
      const otn = config.trainIdentification.otn;
      journey.journeyProfile.trainIdentification = childElement(train!, 'OTN_ID', (node) =>
        textChild(
          textChild(
            textChild(node, 'teltsi_Company', otn.company),
            'teltsi_OperationalTrainNumber',
            otn.operationalTrainNumber,
          ),
          'teltsi_StartDate',
          otn.startDate,
        ),
      );
    } else if (['trainLength', 'trainWeight', 'trainMaxSpeed', 'brakeSeries'].includes(key)) {
      const tc = journey.trainCharacteristics[0];
      tc.opaqueChildren = patchNamed(tc.opaqueChildren ?? [], 'TC_Features', (node) => {
        let updated = node;
        for (const name of ['trainLength', 'trainWeight', 'trainMaxSpeed'] as const) {
          if (config[name] !== originalConfig[name])
            updated = attribute(
              updated,
              name,
              config[name] === undefined ? undefined : String(config[name]),
            );
        }
        if (!equal(config.brakeSeries, originalConfig.brakeSeries)) {
          updated = attribute(
            attribute(updated, 'trainCategoryCode', config.brakeSeries.trainSeries),
            'brakedWeightPercentage',
            String(config.brakeSeries.brakedWeightPercentage),
          );
        }
        return updated;
      });
    } else if (key === 'ruId') {
      const tc = journey.trainCharacteristics[0];
      tc.opaqueChildren = patchNamed(tc.opaqueChildren ?? [], 'TC_RU_ID', (node) => ({
        ...node,
        children: [{ kind: 'text', value: config.ruId ?? '' }],
      }));
      for (const spr of journey.journeyProfile.segmentProfileReferences) {
        spr.trainCharacteristicsRefs = spr.trainCharacteristicsRefs.map((ref) => ({
          ...ref,
          opaqueChildren: ref.opaqueChildren?.map((node) =>
            node.kind === 'element' && node.name === 'TC_RU_ID'
              ? { ...node, children: [{ kind: 'text', value: config.ruId ?? '' }] }
              : node,
          ),
        }));
      }
    } else if (key === 'versions') {
      if (!equal(config.versions.segmentProfile, originalConfig.versions.segmentProfile)) {
        const version = config.versions.segmentProfile;
        for (const sp of journey.segmentProfiles) {
          sp.majorVersion = String(version.major);
          sp.minorVersion = String(version.minor);
        }
        for (const ref of journey.journeyProfile.segmentProfileReferences) {
          ref.majorVersion = String(version.major);
          ref.minorVersion = String(version.minor);
        }
      }
      if (
        !equal(config.versions.trainCharacteristics, originalConfig.versions.trainCharacteristics)
      ) {
        const version = config.versions.trainCharacteristics;
        for (const tc of journey.trainCharacteristics) {
          tc.majorVersion = String(version.major);
          tc.minorVersion = String(version.minor);
        }
        for (const spr of journey.journeyProfile.segmentProfileReferences)
          for (const ref of spr.trainCharacteristicsRefs) {
            ref.majorVersion = String(version.major);
            ref.minorVersion = String(version.minor);
          }
      }
    } else if (key === 'infrastructureManagerId') {
      for (const sp of journey.segmentProfiles)
        sp.opaqueChildren = patchNamed(sp.opaqueChildren ?? [], 'SP_Zone', (zone) =>
          textChild(zone, 'IM_ID', config.infrastructureManagerId),
        );
      for (const ref of journey.journeyProfile.segmentProfileReferences)
        ref.opaqueChildren = patchNamed(ref.opaqueChildren ?? [], 'SP_Zone', (zone) =>
          textChild(zone, 'IM_ID', config.infrastructureManagerId),
        );
    } else fail(`Editing ${key}`);
  }
  return journey;
}

function equal(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
function field(value: object, key: string): unknown {
  return Reflect.get(value, key);
}
function attribute(
  node: OpaqueXmlElement,
  name: string,
  value: string | undefined,
): OpaqueXmlElement {
  const exists = node.attributes.some((entry) => entry.name === name);
  return {
    ...node,
    attributes: node.attributes
      .flatMap((entry) =>
        entry.name === name ? (value === undefined ? [] : [{ name, value }]) : [entry],
      )
      .concat(!exists && value !== undefined ? [{ name, value }] : []),
  };
}
function patchAt(
  nodes: readonly OpaqueXmlNode[],
  path: readonly number[],
  operation: (node: OpaqueXmlElement) => OpaqueXmlElement,
): readonly OpaqueXmlNode[] {
  const [index, ...rest] = path;
  const node = nodes[index];
  if (!node || node.kind !== 'element')
    throw new Error('The retained XML source address is invalid.');
  return nodes.map((entry, i) =>
    i !== index
      ? entry
      : rest.length
        ? { ...node, children: patchAt(node.children, rest, operation) }
        : operation(node),
  );
}
function patchNamed(
  nodes: readonly OpaqueXmlNode[],
  name: string,
  operation: (node: OpaqueXmlElement) => OpaqueXmlElement,
): readonly OpaqueXmlNode[] {
  const index = nodes.findIndex((node) => node.kind === 'element' && node.name === name);
  if (index < 0) throw new Error(`Cannot edit missing ${name}; use Full SFERA mode.`);
  return patchAt(nodes, [index], operation);
}
function childElement(
  node: OpaqueXmlElement,
  name: string,
  operation: (node: OpaqueXmlElement) => OpaqueXmlElement,
): OpaqueXmlElement {
  return { ...node, children: patchNamed(node.children, name, operation) };
}
function textChild(
  node: OpaqueXmlElement,
  name: string,
  value: string | undefined,
): OpaqueXmlElement {
  const children = node.children.filter((child) => child.kind !== 'element' || child.name !== name);
  const replacement: OpaqueXmlElement = {
    kind: 'element',
    name,
    attributes: [],
    children: [{ kind: 'text', value: value ?? '' }],
  };
  const index = node.children.findIndex((child) => child.kind === 'element' && child.name === name);
  if (index >= 0)
    return {
      ...node,
      children: node.children.flatMap((child, i) =>
        i === index ? (value === undefined ? [] : [replacement]) : [child],
      ),
    };
  return { ...node, children: value === undefined ? children : [...children, replacement] };
}
