import { redistribute, type LocationCode } from '../domain';
import { applyRedistribution, locationFloor, segmentLength } from './journey-locations';
import type { IndexedJourneyPoint } from './journey-projection';
import {
  children,
  constrainedTimingPointId,
  firstChild,
  locationCode,
  readLocationCode,
  timingPoints,
} from './sfera-xml-lookup';
import { removeElement } from './xml-edit';

/** What a delete leaves behind that the user should know of before confirming it. */
export interface DeletePreview {
  /** The TAF_TAP_Location stays, because another TimingPoint still refers to it. */
  readonly keptLocation?: LocationCode & {
    readonly usedBy: { readonly timingPointId: string; readonly segmentProfileId: string };
  };
}

/** What deleting the JourneyPoint would remove and keep. Changes nothing. */
export function previewDelete(entry: IndexedJourneyPoint): DeletePreview {
  const plan = planDelete(entry);
  if (!plan.keptBy || !('nodes' in entry)) {
    return {};
  }
  return {
    keptLocation: {
      ...readLocationCode(firstChild(entry.nodes.timingPoint, 'TAF_TAP_LocationReference')),
      usedBy: {
        timingPointId: plan.keptBy.getAttribute('TP_ID') ?? '',
        segmentProfileId: plan.keptBy.ownerDocument.documentElement.getAttribute('SP_ID') ?? '',
      },
    },
  };
}

/**
 * Deletes a JourneyPoint. A Service Point loses the constraint of its card, its TimingPoint when
 * no other constraint in the same SegmentProfileReference references it, and then its
 * TAF_TAP_Location when no other TimingPoint of the same SegmentProfile refers to it. Containers
 * left empty stay. The SegmentProfile then runs the removal Redistribution, which moves no
 * JourneyPoint and lets SP_Length follow the last one.
 */
export function deleteJourneyPoint(
  entry: IndexedJourneyPoint,
  entries: readonly IndexedJourneyPoint[],
): void {
  planDelete(entry).remove.forEach(removeElement);
  const { segment } = entry;
  const segmentEntries = entries.filter((candidate) => candidate.segment === segment);
  applyRedistribution(
    segment,
    segmentEntries.filter((candidate) => candidate !== entry),
    redistribute(
      segmentEntries.map((candidate) => candidate.point.location),
      segmentLength(segment.segmentProfile),
      locationFloor(segment),
      { kind: 'remove', index: segmentEntries.indexOf(entry) },
    ),
  );
}

interface DeletePlan {
  readonly remove: readonly Element[];
  /** The TimingPoint that keeps the TAF_TAP_Location, when the TimingPoint goes. */
  readonly keptBy?: Element;
}

function planDelete(entry: IndexedJourneyPoint): DeletePlan {
  if ('signal' in entry) {
    return { remove: [entry.signal] };
  }
  const { constraint, timingPoint, tafTapLocation } = entry.nodes;
  const timingPointId = timingPoint.getAttribute('TP_ID');
  const constrainedElsewhere = children(entry.segment.reference, 'TimingPointConstraints').some(
    (other) => other !== constraint && constrainedTimingPointId(other) === timingPointId,
  );
  if (constrainedElsewhere) {
    return { remove: [constraint] };
  }
  if (!tafTapLocation) {
    return { remove: [constraint, timingPoint] };
  }
  const code = locationCode(firstChild(timingPoint, 'TAF_TAP_LocationReference'));
  const keptBy = timingPoints(entry.segment.segmentProfile).find(
    (other) =>
      other !== timingPoint &&
      locationCode(firstChild(other, 'TAF_TAP_LocationReference')) === code,
  );
  return keptBy
    ? { remove: [constraint, timingPoint], keptBy }
    : { remove: [constraint, timingPoint, tafTapLocation] };
}
