import type {
  FixtureJourney,
  Journey,
  OpaqueXmlElement,
  OpaqueXmlNode,
  TimelinePoint,
  TimelineSegment,
} from '../domain';

const element = (
  name: string,
  attrs: Record<string, string> = {},
  children: readonly OpaqueXmlNode[] = [],
): OpaqueXmlElement => ({
  kind: 'element',
  name,
  attributes: Object.entries(attrs).map(([name, value]) => ({ name, value })),
  children,
});
const attr = (node: OpaqueXmlElement, name: string) =>
  node.attributes.find((entry) => entry.name === name)?.value;
const child = (node: OpaqueXmlElement, name: string) =>
  node.children.find(
    (entry): entry is OpaqueXmlElement => entry.kind === 'element' && entry.name === name,
  );
const text = (node: OpaqueXmlElement) =>
  node.children
    .filter((entry) => entry.kind === 'text')
    .map((entry) => entry.value)
    .join('');
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Decode only ranges whose endpoints resolve unambiguously; retain everything else as source XML. */
export function readImportedRanges(
  journey: Journey,
  timeline: readonly TimelinePoint[],
): TimelineSegment[] {
  const stations = timeline.filter((point) => point.kind === 'servicePoint');
  const result: TimelineSegment[] = [];
  const pending: TimelineSegment[] = [];
  journey.journeyProfile.segmentProfileReferences.forEach((spr, sprIndex) => {
    const station = stations[sprIndex];
    if (!station) return;
    const endpoint = (raw: string | undefined) => {
      if (raw === undefined) return undefined;
      const matches = timeline.filter(
        (point) =>
          (point.id === station.id || point.owningServicePointId === station.id) &&
          point.localPositionMeters === Number(raw),
      );
      return matches.length === 1 ? matches[0].id : undefined;
    };
    (spr.opaqueChildren ?? []).forEach((node, childIndex) => {
      if (node.kind !== 'element') return;
      const source = [{ sprIndex, childIndex }];
      if (node.name === 'TemporaryConstraints' && attr(node, 'temporaryConstraintType') === 'ASR') {
        const asr = child(node, 'AdditionalSpeedRestriction');
        if (!asr) return;
        const rawSpeed = attr(asr, 'ASR_Speed');
        const speed = rawSpeed === undefined ? undefined : Number(rawSpeed);
        if (speed !== undefined && !Number.isFinite(speed)) return;
        const reasonNode = child(node, 'TemporaryConstraintReason');
        const reason = reasonNode ? text(reasonNode) : undefined;
        const qualifier = attr(node, 'startEndQualifier');
        const startPointId = endpoint(attr(node, 'startLocation'));
        const endPointId = endpoint(attr(node, 'endLocation'));
        if ((qualifier === 'Starts' || qualifier === 'StartsEnds') && startPointId) {
          const range: TimelineSegment = {
            kind: 'additionalSpeedRestriction',
            startPointId,
            endPointId: endPointId ?? startPointId,
            speed,
            reason,
            source,
          };
          if (qualifier === 'StartsEnds' && endPointId) result.push(range);
          else if (qualifier === 'Starts') pending.push(range);
        } else if (qualifier === 'Ends' || qualifier === 'WholeSP') {
          const candidates = pending.filter(
            (range) =>
              range.kind === 'additionalSpeedRestriction' &&
              range.speed === speed &&
              range.reason === reason,
          );
          if (candidates.length !== 1) return;
          const range = candidates[0];
          range.source = [...range.source!, ...source];
          if (qualifier === 'Ends' && endPointId) {
            range.endPointId = endPointId;
            pending.splice(pending.indexOf(range), 1);
            result.push(range);
          }
        }
      } else if (node.name === 'JP_ContextInformation') {
        const nsp = child(node, 'JP_ContextInformation_NSPs');
        if (!nsp || text(child(nsp, 'NSP_GroupName') ?? element('')) !== 'bracketStation') return;
        // Own only an isolated bracket context, never unrelated siblings.
        if (node.children.filter((entry) => entry.kind === 'element').length !== 1) return;
        const parameter = (name: string) =>
          nsp.children.find(
            (entry): entry is OpaqueXmlElement =>
              entry.kind === 'element' &&
              entry.name === 'NetworkSpecificParameter' &&
              attr(entry, 'name') === name,
          );
        const start = stations[Number(attr(parameter('startSpr') ?? element(''), 'value'))];
        const end = stations[Number(attr(parameter('endSpr') ?? element(''), 'value'))];
        if (!start || !end) return;
        const existing = result.find(
          (range) =>
            range.kind === 'bracketStation' &&
            range.startPointId === start.id &&
            range.endPointId === end.id,
        );
        if (existing) existing.source = [...existing.source!, ...source];
        else
          result.push({
            kind: 'bracketStation',
            startPointId: start.id,
            endPointId: end.id,
            source,
          });
      }
    });
  });
  return result.sort(
    (a, b) =>
      a.source![0].sprIndex - b.source![0].sprIndex ||
      a.source![0].childIndex - b.source![0].childIndex,
  );
}

/** Apply range deltas to retained SPRs; untouched constraints and context remain verbatim. */
export function projectImportedRanges(fixture: FixtureJourney, journey: Journey): void {
  const baseline = fixture.trainConfig.sourceDocument!.baseline;
  if (same(fixture.segments, baseline.segments)) return;
  const removals = new Map<number, Set<number>>();
  const additions = new Map<number, OpaqueXmlNode[]>();
  const originals = baseline.segments;
  for (const original of originals) {
    const current = fixture.segments.find(
      (range) => range.source && same(range.source, original.source),
    );
    if (same(current, original)) continue;
    for (const address of original.source ?? []) {
      const indexes = removals.get(address.sprIndex) ?? new Set<number>();
      indexes.add(address.childIndex);
      removals.set(address.sprIndex, indexes);
    }
  }
  const stations = fixture.timeline.filter((point) => point.kind === 'servicePoint');
  for (const range of fixture.segments) {
    const original = range.source && originals.find((entry) => same(entry.source, range.source));
    if (original && same(range, original)) continue;
    const start = fixture.timeline.find((point) => point.id === range.startPointId);
    const end = fixture.timeline.find((point) => point.id === range.endPointId);
    if (!start || !end) throw new Error('Range endpoints no longer exist.');
    const owner = (point: TimelinePoint) =>
      stations.findIndex(
        (station) =>
          station.id === (point.kind === 'servicePoint' ? point.id : point.owningServicePointId),
      );
    const from = owner(start);
    const to = owner(end);
    if (
      from < 0 ||
      to < from ||
      (from === to && (start.localPositionMeters ?? 0) > (end.localPositionMeters ?? 0))
    )
      throw new Error('End point must come after the start point.');
    for (let index = from; index <= to; index++) {
      const qualifier =
        from === to ? 'StartsEnds' : index === from ? 'Starts' : index === to ? 'Ends' : 'WholeSP';
      const positions: Record<string, string> = { startEndQualifier: qualifier };
      if (index === from) positions['startLocation'] = String(start.localPositionMeters ?? 0);
      if (index === to) positions['endLocation'] = String(end.localPositionMeters ?? 0);
      let node: OpaqueXmlElement;
      if (range.kind === 'additionalSpeedRestriction') {
        node = element('TemporaryConstraints', { ...positions, temporaryConstraintType: 'ASR' }, [
          element(
            'AdditionalSpeedRestriction',
            range.speed === undefined ? {} : { ASR_Speed: String(range.speed) },
          ),
          ...(range.reason === undefined
            ? []
            : [element('TemporaryConstraintReason', {}, [{ kind: 'text', value: range.reason }])]),
        ]);
      } else {
        const company = fixture.trainConfig.trainIdentification.otn.company;
        node = element('JP_ContextInformation', {}, [
          element('JP_ContextInformation_NSPs', {}, [
            element('teltsi_Company', {}, [{ kind: 'text', value: company }]),
            element('NSP_GroupName', {}, [{ kind: 'text', value: 'bracketStation' }]),
            element('NetworkSpecificParameter', { name: 'startSpr', value: String(from) }),
            element('NetworkSpecificParameter', { name: 'endSpr', value: String(to) }),
            element('JP_ContextInformation_NSP_Constraints', positions),
          ]),
        ]);
      }
      const address = original?.source?.find((entry) => entry.sprIndex === index);
      const retained =
        address &&
        journey.journeyProfile.segmentProfileReferences[index].opaqueChildren?.[address.childIndex];
      if (retained?.kind === 'element') node = mergeEditedRange(retained, node);
      const nodes = additions.get(index) ?? [];
      nodes.push(node);
      additions.set(index, nodes);
    }
  }
  journey.journeyProfile.segmentProfileReferences.forEach((spr, index) => {
    if (!removals.has(index) && !additions.has(index)) return;
    spr.opaqueChildren = (spr.opaqueChildren ?? [])
      .filter((_, childIndex) => !removals.get(index)?.has(childIndex))
      .concat(additions.get(index) ?? []);
    if (spr.opaqueChildren.length === 0) delete spr.opaqueChildren;
  });
}

function mergeEditedRange(original: OpaqueXmlElement, updated: OpaqueXmlElement): OpaqueXmlElement {
  const managed = new Set([
    ...updated.attributes.map((entry) => entry.name),
    'startLocation',
    'endLocation',
    ...(original.name === 'AdditionalSpeedRestriction' ? ['ASR_Speed'] : []),
  ]);
  const names = new Set(
    updated.children.filter((node) => node.kind === 'element').map((node) => node.name),
  );
  if (original.name === 'TemporaryConstraints') names.add('TemporaryConstraintReason');
  return {
    ...original,
    attributes: [
      ...original.attributes.filter((entry) => !managed.has(entry.name)),
      ...updated.attributes,
    ],
    children: [
      ...original.children.filter((node) =>
        node.kind === 'element'
          ? !names.has(node.name)
          : !updated.children.some((entry) => entry.kind === 'text'),
      ),
      ...updated.children.map((node) => {
        if (node.kind !== 'element') return node;
        const previous = original.children.find(
          (entry): entry is OpaqueXmlElement =>
            entry.kind === 'element' &&
            entry.name === node.name &&
            (node.name !== 'NetworkSpecificParameter' ||
              attr(entry, 'name') === attr(node, 'name')),
        );
        return previous ? mergeEditedRange(previous, node) : node;
      }),
    ],
  };
}
