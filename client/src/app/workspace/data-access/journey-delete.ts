import type { JourneyFiles } from './journey-files';
import type { IndexedJourneyPoint } from './journey-projection';
import {
  children,
  childText,
  constrainedTimingPointId,
  firstChild,
  locationCode,
} from './sfera-xml-lookup';
import { removeElement } from './xml-edit';

/** What a delete leaves behind that the user should know of before confirming it. */
export interface DeletePreview {
  /** The TAF_TAP_Location stays, because another TimingPoint still refers to it. */
  readonly keptLocation?: {
    readonly countryCode: string;
    readonly primaryLocationCode: string;
    readonly usedBy: { readonly timingPointId: string; readonly segmentProfileId: string };
  };
}

/** What deleting the JourneyPoint would remove and keep. Changes nothing. */
export function previewDelete(entry: IndexedJourneyPoint, files: JourneyFiles): DeletePreview {
  const plan = planDelete(entry, files);
  if (!plan.keptBy || !('nodes' in entry)) {
    return {};
  }
  const reference = firstChild(entry.nodes.timingPoint, 'TAF_TAP_LocationReference');
  return {
    keptLocation: {
      countryCode: childText(reference, 'teltsi_CountryCodeISO') ?? '',
      primaryLocationCode: childText(reference, 'teltsi_LocationPrimaryCode') ?? '',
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
 * TAF_TAP_Location when no other TimingPoint of the Journey refers to it. Containers left empty stay.
 */
export function deleteJourneyPoint(entry: IndexedJourneyPoint, files: JourneyFiles): void {
  planDelete(entry, files).remove.forEach(removeElement);
}

interface DeletePlan {
  readonly remove: readonly Element[];
  /** The TimingPoint that keeps the TAF_TAP_Location, when the TimingPoint goes. */
  readonly keptBy?: Element;
}

function planDelete(entry: IndexedJourneyPoint, files: JourneyFiles): DeletePlan {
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
  const keptBy = files.segmentProfiles
    .flatMap((document) =>
      children(firstChild(document.xml.documentElement, 'SP_Points'), 'TimingPoint'),
    )
    .find(
      (other) =>
        other !== timingPoint &&
        locationCode(firstChild(other, 'TAF_TAP_LocationReference')) === code,
    );
  return keptBy
    ? { remove: [constraint, timingPoint], keptBy }
    : { remove: [constraint, timingPoint, tafTapLocation] };
}
